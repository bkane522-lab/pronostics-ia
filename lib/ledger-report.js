const {summarize,validProbabilities,outcomeIndex}=require('./evaluation');
const OVERDUE_HOURS=36;
function report(rows,now=Date.now()){
 const groups=new Map(),late=[];let lastObserved=null;
 const bins=['1','X','2'].map(outcome=>({outcome,bins:Array.from({length:5},(_,i)=>({from:i/5,to:(i+1)/5,count:0,probability_sum:0,observed:0}))}));
 for(const row of rows){
  if(!groups.has(row.league))groups.set(row.league,[]);groups.get(row.league).push(row);
  const kickoff=Date.parse(row.kickoff);
  if(!row.result&&Number.isFinite(kickoff)&&now-kickoff>=OVERDUE_HOURS*3600000)late.push(row);
  const observed=Date.parse(row.result&&row.result.observed_at);
  if(Number.isFinite(observed)&&observed<=now&&(lastObserved===null||observed>lastObserved))lastObserved=observed;
  const r=row.result,index=r&&r.status==='settled'?outcomeIndex(r.home,r.away):null;
  if(index===null||!validProbabilities(row.probabilities))continue;
  row.probabilities.forEach((p,i)=>{const bin=bins[i].bins[Math.min(4,Math.floor(p*5))];bin.count++;bin.probability_sum+=p;bin.observed+=Number(index===i);});
 }
 return {overdue_hours:OVERDUE_HOURS,overdue_count:late.length,
  oldest_pending_kickoff:late.length?new Date(Math.min(...late.map(r=>Date.parse(r.kickoff)))).toISOString():null,
  latest_result_observed_at:lastObserved===null?null:new Date(lastObserved).toISOString(),
  leagues:[...groups].sort(([a],[b])=>String(a).localeCompare(String(b))).map(([league,items])=>({league,...summarize(items)})),
  outcome_calibration:bins.map(group=>({outcome:group.outcome,bins:group.bins.filter(b=>b.count).map(b=>({from:b.from,to:b.to,count:b.count,mean_probability:b.probability_sum/b.count,observed_frequency:b.observed/b.count}))}))};
}
function cell(value){
 let text=value===undefined||value===null?'':String(value);
 // CSV quoting alone does not stop spreadsheet formulas in names or text fields.
 if(/^[\s\u0000-\u001f]*[=+@-]/.test(text))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}
function csv(rows){
 const header=['id','fixture_id','model_version','league','home','away','kickoff_utc','recorded_at_utc','p_home','p_draw','p_away','pick_1x2','status','actual_home','actual_away','actual_1x2','correct','observed_at_utc'];
 const lines=rows.map(row=>{
  const p=row.probabilities||[],r=row.result,index=r&&r.status==='settled'?outcomeIndex(r.home,r.away):null;
  const valid=validProbabilities(p),pick=valid?p.indexOf(Math.max(...p)):null;
  const status=!r?'pending':r.status==='void'?'void':index!==null&&valid?'settled':'invalid';
  return [row.id,row.fixture_id,row.model_version,row.league,row.home,row.away,row.kickoff,row.recorded_at,...[0,1,2].map(i=>valid?p[i]:null),pick===null?null:['1','X','2'][pick],status,
   index===null?null:r.home,index===null?null:r.away,index===null?null:['1','X','2'][index],status==='settled'?Number(pick===index):null,r&&r.observed_at].map(cell).join(';');
 });
 return '\uFEFF'+[header.map(cell).join(';'),...lines].join('\r\n')+'\r\n';
}
module.exports={report,csv,OVERDUE_HOURS};
