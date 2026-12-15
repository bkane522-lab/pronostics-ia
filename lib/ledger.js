const {validProbabilities,summarize}=require('./evaluation');
const {MODEL_VERSION}=require('./probabilities');
const {report,csv}=require('./ledger-report');
const SELECT='id,fixture_id,model_version,league,home,away,kickoff,recorded_at,source_received_at,p_home,p_draw,p_away,samples_home,samples_away,lambda_home,lambda_away';
function configured(){return !!(process.env.SUPABASE_URL&&(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY));}
async function rest(path,{method='GET',body,prefer}={}){
 const url=new URL(process.env.SUPABASE_URL);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw new Error('Ledger configuration invalid');
 const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key||key.startsWith('sb_publishable_'))throw new Error('Ledger configuration invalid');
 const headers={apikey:key,'Content-Type':'application/json'};
 // New secret keys are not JWTs. Legacy service_role keys need Bearer auth.
 if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 if(prefer)headers.Prefer=prefer;
 const response=await fetch(url.origin+'/rest/v1/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw new Error('Ledger database unavailable');
 if(response.status===204)return [];
 const text=await response.text(),data=text?JSON.parse(text):[];
 if(Array.isArray(data)&&response.headers){const range=response.headers.get('content-range')||'';const count=range.match(/\/(\d+)$/);if(count)data.total=Number(count[1]);}
 return data;
}
async function recordForecast(fixture,prediction,league,receivedAt,now=Date.now()){
 if(!configured())return {state:'not_configured'};
 if(!fixture||!Number.isSafeInteger(fixture.id)||fixture.id<=0||!prediction||!validProbabilities(prediction.probabilities))return {state:'not_eligible'};
 const found=await rest('pia_predictions?select=id,recorded_at&fixture_id=eq.'+fixture.id+'&model_version=eq.'+encodeURIComponent(prediction.model_version)+'&limit=1');
 if(found.length)return {state:'recorded',id:found[0].id,recorded_at:found[0].recorded_at};
 if(!['SCHEDULED','TIMED'].includes(fixture.status)||Date.parse(fixture.date)<=now+300000)return {state:'too_late'};
 const received=Date.parse(receivedAt);
 if(!Number.isFinite(received)||received<now-900000||received>now+60000)return {state:'stale_source'};
 const [p_home,p_draw,p_away]=prediction.probabilities;
 const payload={fixture_id:fixture.id,model_version:prediction.model_version,league,home:fixture.home,away:fixture.away,kickoff:fixture.date,
  source_received_at:receivedAt,p_home,p_draw,p_away,samples_home:prediction.samples_home,samples_away:prediction.samples_away,
  lambda_home:prediction.lambda_home,lambda_away:prediction.lambda_away};
 const rows=await rest('pia_predictions?on_conflict=fixture_id,model_version',{method:'POST',body:payload,prefer:'resolution=ignore-duplicates,return=representation'});
 if(rows.length)return {state:'recorded',id:rows[0].id,recorded_at:rows[0].recorded_at};
 const existing=await rest('pia_predictions?select=id,recorded_at&fixture_id=eq.'+fixture.id+'&model_version=eq.'+encodeURIComponent(prediction.model_version)+'&limit=1');
 if(!existing.length)throw new Error('Snapshot not confirmed');
 return {state:'recorded',id:existing[0].id,recorded_at:existing[0].recorded_at};
}
async function readSnapshots(){
 const rows=[],maximum=10000,ids=new Set();let watermark=null,total=null;
 while(rows.length<maximum){
  const batch=await rest('pia_predictions?select='+SELECT+'&order=id.desc&limit='+Math.min(500,maximum-rows.length)+'&offset='+rows.length+(watermark===null?'':'&id=lte.'+watermark),{prefer:'count=exact'});
  if(!Number.isSafeInteger(batch.total))throw new Error('Ledger row count unconfirmed');
  if(total===null){total=batch.total;if(batch.length)watermark=batch[0].id;}
  else if(batch.total!==total)throw new Error('Ledger changed during read; retry');
  for(const row of batch){if(ids.has(row.id)||row.id>watermark)throw new Error('Inconsistent ledger page');ids.add(row.id);}
  rows.push(...batch);
  if(rows.length===total)return {rows,truncated:false};
  if(!batch.length||rows.length>total)throw new Error('Incomplete ledger read');
 }
 return {rows,truncated:true};
}

async function readResults(ids){
 const results=new Map(),unique=[...new Set(ids)];
 for(let i=0;i<unique.length;i+=200){
  let offset=0,total=null;
  for(;;){
   const batch=await rest('pia_results?select=fixture_id,status,home,away,actual_kickoff,observed_at,source_status&fixture_id=in.('+unique.slice(i,i+200).join(',')+')&order=fixture_id.asc&limit=200&offset='+offset,{prefer:'count=exact'});
   if(!Number.isSafeInteger(batch.total))throw new Error('Result count unconfirmed');
   if(total===null)total=batch.total;else if(total!==batch.total)throw new Error('Results changed during read; retry');
   batch.forEach(row=>{if(results.has(row.fixture_id))throw new Error('Duplicate result page');results.set(row.fixture_id,row);});offset+=batch.length;
   if(offset>=batch.total)break;
   if(!batch.length)throw new Error('Incomplete result read');
  }
 }
 return results;
}

function publicRow(row,result){
 let outcome=result?{status:result.status,home:result.home,away:result.away,observed_at:result.observed_at,source_status:result.source_status}:null;
 if(result&&result.status==='settled'&&Date.parse(row.recorded_at)>=Date.parse(result.actual_kickoff)-300000)outcome={status:'void',reason:'Horaire avancé : délai avant match non respecté.'};
 return {id:row.id,fixture_id:row.fixture_id,model_version:row.model_version,league:row.league,home:row.home,away:row.away,kickoff:row.kickoff,
  recorded_at:row.recorded_at,expected_goals:{home:row.lambda_home,away:row.lambda_away},probabilities:[row.p_home,row.p_draw,row.p_away],samples_home:row.samples_home,samples_away:row.samples_away,result:outcome};
}
async function ledgerDataset(model){
 const {rows,truncated}=await readSnapshots();
 const models=[...new Set([MODEL_VERSION,...rows.map(x=>x.model_version)])];
 const selected=rows.filter(x=>x.model_version===model);
 const results=await readResults(selected.map(x=>x.fixture_id));
 return {models,truncated,rows:selected.map(row=>publicRow(row,results.get(row.fixture_id)))};
}
async function publicLedger({model=MODEL_VERSION,page=1,league=''}={}){
 if(!configured())return {configured:false,model_version:MODEL_VERSION,entries:[],summary:null};
 const dataset=await ledgerDataset(model),all=dataset.rows;
 const publicRows=league?all.filter(x=>x.league===league):all;
 const perPage=30,start=(page-1)*perPage;
 return {configured:true,model_version:model,models:dataset.models,generated_at:new Date().toISOString(),truncated:dataset.truncated,
  league,leagues:[...new Set(all.map(x=>x.league))].sort(),
  report:dataset.truncated?null:report(publicRows),
  summary:dataset.truncated?null:summarize(publicRows),entries:publicRows.slice(start,start+perPage),page,pages:Math.ceil(publicRows.length/perPage),
  selection:'Rencontres analysées à la demande, minimum 5 matchs joués par équipe, première estimation enregistrée plus de 5 minutes avant le coup d’envoi. Aucun ancien pronostic local importé.'};
}
async function exportLedger({model=MODEL_VERSION,league=''}={}){
 if(!configured())throw new Error('Ledger not configured');
 const dataset=await ledgerDataset(model);
 if(dataset.truncated)throw new Error('Export incomplete; refused');
 return csv(league?dataset.rows.filter(x=>x.league===league):dataset.rows);
}

function settlement(fixture,receivedAt){
 if(!fixture||!Number.isSafeInteger(fixture.id)||!Number.isFinite(Date.parse(fixture.date)))return null;
 const base={fixture_id:fixture.id,actual_kickoff:fixture.date,source_received_at:receivedAt,source_status:fixture.status};
 if(['CANCELLED','AWARDED'].includes(fixture.status))return {...base,status:'void',home:null,away:null};
 if(fixture.status!=='FINISHED')return null;
 // 1X2 is evaluated after regulation time, not extra time or penalties.
 const h=fixture.duration==='REGULAR'?fixture.hg:fixture.regularHg;
 const a=fixture.duration==='REGULAR'?fixture.ag:fixture.regularAg;
 if(!Number.isInteger(h)||!Number.isInteger(a)||h<0||a<0)return null;
 return {...base,status:'settled',home:h,away:a};
}
async function syncResults(getFixtures){
 if(!configured())return {configured:false};
 const {rows,truncated}=await readSnapshots();
 if(truncated)throw new Error('Ledger too large for this sync; migration required');
 const leagues=[...new Set(rows.map(x=>x.league))];
 const ids=new Set(rows.map(x=>x.fixture_id));let updated=0;const failures=[];
 for(const league of leagues){
  try{
   const fixtures=await getFixtures(league);
   if(!fixtures.retrievedAt)throw new Error('Unknown source date');
   const settled=fixtures.filter(x=>ids.has(x.id)).map(f=>settlement(f,fixtures.retrievedAt)).filter(Boolean);
   if(settled.length){await rest('pia_results?on_conflict=fixture_id',{method:'POST',body:settled,prefer:'resolution=merge-duplicates,return=minimal'});updated+=settled.length;}
  }catch(_){failures.push(league);}
 }
 return {configured:true,updated,failed_leagues:failures};
}
module.exports={configured,recordForecast,publicLedger,readSnapshots,settlement,syncResults,publicRow,exportLedger};
