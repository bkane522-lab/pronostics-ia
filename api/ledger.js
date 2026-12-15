const {publicLedger,exportLedger}=require('../lib/ledger');
const {MODEL_VERSION}=require('../lib/probabilities');
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Méthode non autorisée.'});}
 const url=new URL(req.url,'https://pronostics-ia.local');
 const model=url.searchParams.get('model')||MODEL_VERSION;
 const league=url.searchParams.get('league')||'';
 const format=url.searchParams.get('format')||'json';
 const page=Number(url.searchParams.get('page')||1);
 if(!['json','csv'].includes(format)||(league&&!/^[a-zA-Z0-9_-]{1,80}$/.test(league))||!/^[a-zA-Z0-9._-]{1,80}$/.test(model)||!Number.isInteger(page)||page<1||page>334)return res.status(400).json({error:'Paramètres invalides.'});
 try{
  if(format==='csv'){
   const content=await exportLedger({model,league});
   res.setHeader('Content-Type','text/csv; charset=utf-8');
   res.setHeader('Content-Disposition','attachment; filename="pronostics-'+model+(league?'-'+league:'')+'.csv"');
   res.setHeader('X-Content-Type-Options','nosniff');
   return res.status(200).send(content);
  }
  return res.status(200).json(await publicLedger({model,page,league}));
 }
 catch(_){return res.status(503).json({error:'Le bilan serveur est temporairement indisponible. Aucun résultat local ne le remplace.'});}
};
