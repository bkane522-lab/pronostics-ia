const {timingSafeEqual}=require('node:crypto');
const {syncResults}=require('../lib/ledger');
const {getSeasonFixtures}=require('./api-football');
const {LEAGUES}=require('./leagues');
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Méthode non autorisée.'});}
 const expected=process.env.CRON_SECRET?'Bearer '+process.env.CRON_SECRET:'';
 const actual=String(req.headers&&req.headers.authorization||'');
 if(!expected||Buffer.byteLength(expected)!==Buffer.byteLength(actual)||!timingSafeEqual(Buffer.from(expected),Buffer.from(actual)))return res.status(401).json({error:'Accès réservé à la synchronisation serveur.'});
 try{
  const result=await syncResults(slug=>{
   const league=LEAGUES.find(x=>x.slug===slug);
   if(!league)throw new Error('Unknown competition');
   return getSeasonFixtures(league.code);
  });
  if(!result.configured)return res.status(503).json({error:'Registre non configuré.'});
  return res.status(result.failed_leagues.length?503:200).json(result);
 }catch(_){return res.status(503).json({error:'Synchronisation incomplète. Les pronostics restent enregistrés et les résultats non confirmés restent en attente.'});}
};
