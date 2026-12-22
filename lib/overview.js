const {LEAGUES}=require('../api/leagues');
function overviewWindow(now=Date.now()){
 const day=new Date(now);day.setUTCHours(0,0,0,0);
 const at=offset=>new Date(day.getTime()+offset*86400000).toISOString().slice(0,10);
 return {date_from:at(-3),date_to_exclusive:at(7)};
}
function buildOverview(fixtures,period,now=Date.now()){
 const codes=new Map(LEAGUES.filter(l=>l.live).map(l=>[l.code,l]));
 const seen=new Set(),rows=[];
 for(const f of fixtures){
  const league=codes.get(f.competitionCode),time=Date.parse(f.date);
  if(!league||!Number.isSafeInteger(f.id)||f.id<=0||seen.has(f.id)||!Number.isFinite(time)||!f.home||!f.away||f.home==='?'||f.away==='?')continue;
  if(time<Date.parse(period.date_from)||time>=Date.parse(period.date_to_exclusive))continue;
  seen.add(f.id);rows.push({...f,fixture_id:f.id,league:league.slug,league_label:league.label});
 }
 const future=rows.filter(f=>['SCHEDULED','TIMED'].includes(f.status)&&Date.parse(f.date)>now).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)||a.id-b.id);
 const recent=rows.filter(f=>f.status==='FINISHED').sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)||a.id-b.id);
 const active=rows.filter(f=>['IN_PLAY','PAUSED'].includes(f.status));
 return {ok:true,scope:'all',league:'all',league_label:'Tous les championnats',data_loaded:true,
  source:'football-data.org',retrieved_at:fixtures.retrievedAt||null,period,
  coverage_note:'Rencontres renvoyées pour les compétitions suivies et accessibles au compte fournisseur. Une absence ne garantit pas qu’aucun match n’est prévu. Scores et statuts potentiellement retardés.',
  results_count:recent.length,upcoming_count:future.length,upcoming:future,recent,in_progress:active,
  fixtures:rows.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)),standings:[],
  leagues:LEAGUES.map(l=>({slug:l.slug,label:l.label,live:l.live}))};
}
module.exports={overviewWindow,buildOverview};
