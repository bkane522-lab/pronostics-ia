const {publicLedger}=require('../lib/ledger');
const {MODEL_VERSION}=require('../lib/probabilities');
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Méthode non autorisée.'});}
 const url=new URL(req.url,'https://pronostics-ia.local');
 const model=url.searchParams.get('model')||MODEL_VERSION;
 const page=Number(url.searchParams.get('page')||1);
 if(!/^[a-zA-Z0-9._-]{1,80}$/.test(model)||!Number.isInteger(page)||page<1||page>334)return res.status(400).json({error:'Paramètres invalides.'});
 try{return res.status(200).json(await publicLedger({model,page}));}
 catch(_){return res.status(503).json({error:'Le bilan serveur est temporairement indisponible. Aucun résultat local ne le remplace.'});}
};
