// Version separately from the UI; changes to these rules need a new model ID.
const MODEL_VERSION = 'v19-poisson-1';
const MIN_MATCHES = 5;
function forecast(home, away) {
  if (!home || !away || home.played < MIN_MATCHES || away.played < MIN_MATCHES) return null;
  const values = [home.avgGF, home.avgGA, away.avgGF, away.avgGA];
  if (values.some(x => !Number.isFinite(x) || x < 0)) return null;
  const lambdaHome = Math.max(.2, Math.min(5, (home.avgGF + away.avgGA) / 2));
  const lambdaAway = Math.max(.2, Math.min(5, (away.avgGF + home.avgGA) / 2));
  const poisson = lambda => {
    const out = [Math.exp(-lambda)];
    for (let k=1;k<=20;k++) out[k]=out[k-1]*lambda/k;
    return out;
  };
  const h=poisson(lambdaHome),a=poisson(lambdaAway),p=[0,0,0];
  for(let i=0;i<h.length;i++)for(let j=0;j<a.length;j++)p[i>j?0:i===j?1:2]+=h[i]*a[j];
  const total=p.reduce((s,x)=>s+x,0),probabilities=p.map(x=>x/total);
  const choice=['1','X','2'][probabilities.indexOf(Math.max(...probabilities))];
  return { model_version:MODEL_VERSION, probabilities, choice, lambda_home:lambdaHome,lambda_away:lambdaAway,
    samples_home:home.played,samples_away:away.played,
    method:'Buts moyens marqués/encaissés, deux lois de Poisson indépendantes. Minimum 5 matchs par équipe ; modèle non calibré.' };
}
module.exports={MODEL_VERSION,MIN_MATCHES,forecast};
