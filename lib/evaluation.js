function validProbabilities(p) {
  return Array.isArray(p)&&p.length===3&&p.every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1)&&Math.abs(p.reduce((a,b)=>a+b,0)-1)<1e-6;
}
function outcomeIndex(home,away) {
  if(!Number.isInteger(home)||!Number.isInteger(away)||home<0||away<0)return null;
  return home>away?0:home===away?1:2;
}
function scores(p,index) {
  if(!validProbabilities(p)||![0,1,2].includes(index))throw new Error('Invalid forecast');
  return {brier:p.reduce((sum,value,i)=>sum+(value-(i===index?1:0))**2,0),
    log_loss:-Math.log(Math.max(1e-15,p[index])),
    correct:p.indexOf(Math.max(...p))===index};
}
function summarize(rows) {
  const summary={total:rows.length,pending:0,void:0,evaluated:0,invalid:0,correct:0,accuracy:null,brier:null,baseline_brier:null,log_loss:null,baseline_log_loss:null,calibration:[]};
  let brier=0,log=0;
  const bins=Array.from({length:5},(_,i)=>({from:i/5,to:(i+1)/5,count:0,probability_sum:0,correct:0}));
  for(const row of rows){
    const result=row.result;
    if(!result){summary.pending++;continue;}
    if(result.status==='void'){summary.void++;continue;}
    const index=outcomeIndex(result.home,result.away);
    if(result.status!=='settled'||!validProbabilities(row.probabilities)||index===null){summary.invalid++;continue;}
    const s=scores(row.probabilities,index);summary.evaluated++;summary.correct+=Number(s.correct);brier+=s.brier;log+=s.log_loss;
    const confidence=Math.max(...row.probabilities),bin=bins[Math.min(4,Math.floor(confidence*5))];
    bin.count++;bin.probability_sum+=confidence;bin.correct+=Number(s.correct);
  }
  if(summary.evaluated){
    summary.accuracy=summary.correct/summary.evaluated;summary.brier=brier/summary.evaluated;
    summary.log_loss=log/summary.evaluated;summary.baseline_brier=2/3;summary.baseline_log_loss=Math.log(3);
  }
  summary.calibration=bins.filter(x=>x.count).map(x=>({from:x.from,to:x.to,count:x.count,mean_probability:x.probability_sum/x.count,observed_accuracy:x.correct/x.count}));
  return summary;
}
module.exports={validProbabilities,outcomeIndex,scores,summarize};
