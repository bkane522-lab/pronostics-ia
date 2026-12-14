// Derived markets use the exact same independent Poisson rates as the archived 1X2.
// This does not change those rates, the 1X2 probabilities or its model identifier.
function goalMarkets(forecast) {
 if(!forecast)return null;
 const h=forecast.lambda_home,a=forecast.lambda_away;
 if(!Number.isFinite(h)||!Number.isFinite(a)||h<.2||a<.2||h>5||a>5)return null;
 function mass(rate){const p=[Math.exp(-rate)];for(let n=1;n<=20;n++)p[n]=p[n-1]*rate/n;return p;}
 const hp=mass(h),ap=mass(a),cells=[];let total=0,btts=0,over15=0,over25=0;
 for(let i=0;i<hp.length;i++)for(let j=0;j<ap.length;j++){
  const probability=hp[i]*ap[j];total+=probability;cells.push({home:i,away:j,probability});
  if(i>0&&j>0)btts+=probability;if(i+j>1)over15+=probability;if(i+j>2)over25+=probability;
 }
 cells.forEach(c=>{c.probability/=total;});
 cells.sort((x,y)=>y.probability-x.probability||x.home-y.home||x.away-y.away);
 const top=cells.slice(0,6);
 return {method:'Poisson indépendant · mêmes moyennes que le 1X2 · non calibré',
  btts_yes:btts/total,btts_no:1-btts/total,over_15:over15/total,under_15:1-over15/total,
  over_25:over25/total,under_25:1-over25/total,scores:top,
  displayed_mass:top.reduce((s,c)=>s+c.probability,0),retained_mass:total};
}
module.exports={goalMarkets};
