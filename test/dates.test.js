const { test }=require('node:test');
const assert=require('node:assert/strict');
const { filterUpcomingFixtures,getSeasonFixtures }=require('../api/api-football');
const display=require('../public/dashboard-utils');
const now=Date.parse('2026-12-12T12:00:00Z');
test('upcoming server filter excludes past, postponed, cancelled and live fixtures',()=>{
 const rows=[
 {date:'2026-11-27T18:00:00Z',status:'SCHEDULED'},
 {date:'2026-12-13T18:00:00Z',status:'POSTPONED'},
 {date:'2026-12-13T19:00:00Z',status:'CANCELLED'},
 {date:'2026-12-13T20:00:00Z',status:'IN_PLAY'},
 {date:'2026-12-13T18:00:00Z',status:'TIMED'},
 {date:'2026-12-12T18:00:00Z',status:'SCHEDULED'}];
 assert.deepEqual(filterUpcomingFixtures(rows,15,now).map(x=>x.date),['2026-12-12T18:00:00Z','2026-12-13T18:00:00Z']);
});
test('cached dashboard also hides past and invalid matches',()=>{
 assert.equal(display.upcoming([{date:'2026-11-27'},{date:'unknown'},{date:'2026-12-13',status:'À venir'},{date:'2026-12-14',status:'Annulé'}],now).length,1);
});
test('freshness distinguishes snapshots, missing timestamps, and old data',()=>{
 const data={retrieved_at:'2026-12-12T11:58:00Z',source:'football-data.org'};
 assert.equal(display.freshness(data,false,now).stale,false);
 assert.equal(display.freshness(data,true,now).stale,true);
 assert.equal(display.freshness({},false,now).stale,true);
 assert.equal(display.freshness({...data,retrieved_at:'2026-11-27'},false,now).stale,true);
});
test('full dates show the year and do not invent years for legacy dates',()=>{
 assert.match(display.dateLabel('2026-12-13T18:30:00Z'),/2026/);
 assert.equal(display.dateLabel('27/11'),'27/11');
 assert.equal(display.dateLabel(null),'Date non communiquée');
});
test('fixtures keep kickoff time; server cache keeps its original retrieval timestamp',async()=>{
 const oldFetch=global.fetch,oldKey=process.env.FOOTBALL_DATA_KEY;
 process.env.FOOTBALL_DATA_KEY='test';let calls=0;
 global.fetch=async()=>({ok:true,json:async()=>{calls++;return {matches:[{utcDate:'2026-12-13T18:30:00Z',status:'TIMED',homeTeam:{name:'A'},awayTeam:{name:'B'}}]};}});
 try{
 const first=await getSeasonFixtures('TEST');
 assert.equal(first[0].date,'2026-12-13T18:30:00Z');assert.ok(first.retrievedAt);
 const second=await getSeasonFixtures('TEST');assert.equal(second.retrievedAt,first.retrievedAt);assert.equal(calls,1);
 }finally{global.fetch=oldFetch;if(oldKey===undefined)delete process.env.FOOTBALL_DATA_KEY;else process.env.FOOTBALL_DATA_KEY=oldKey;}
});
test('dashboard exposes retrieval time and data source; API outages return 503 for analysis',async()=>{
 const football=require('../api/api-football'),originals={...football};
 const fixtures=[];fixtures.retrievedAt='2026-12-12T10:00:00Z';
 Object.assign(football,{getSeasonFixtures:async()=>fixtures,getStandings:async()=>[],filterRecentFixtures:()=>[],filterUpcomingFixtures:()=>[]});
 const response=()=>({setHeader(){},status(code){this.code=code;return this;},json(data){this.data=data;return this;}});
 try{
 delete require.cache[require.resolve('../api/chat')];
 let chat=require('../api/chat'),res=response();
 await chat({method:'GET',url:'/api/chat?dashboard=1&league=ligue1'},res);
 assert.equal(res.data.retrieved_at,fixtures.retrievedAt);assert.equal(res.data.source,'football-data.org');
 football.getSeasonFixtures=async()=>{throw new Error('test outage');};
 delete require.cache[require.resolve('../api/chat')];chat=require('../api/chat');res=response();
 await chat({method:'POST',url:'/api/chat',body:{match:'PSG vs Marseille'}},res);
 assert.equal(res.code,503);assert.ok(res.data.error);
 }finally{Object.assign(football,originals);delete require.cache[require.resolve('../api/chat')];}
});
