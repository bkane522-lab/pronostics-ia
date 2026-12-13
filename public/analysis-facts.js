(function(root){
 function esc(x){return String(x===null||x===undefined?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');}
 function known(value){return typeof value==='number'&&Number.isFinite(value);}
 function number(value,digits){return known(value)?value.toLocaleString('fr-FR',{maximumFractionDigits:digits===undefined?1:digits}):'Non disponible';}
 function probability(value){return known(value)&&value>=0&&value<=100?number(value)+' %':'Non disponible';}
 function timestamp(value){return value && Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('fr-FR'):'Non disponible';}
 function render(context){
  if(!context)return '<div class="info-box">Les informations sur les données utilisées ne sont pas disponibles pour cette analyse.</div>';
  const labels={available:'Disponible',limited:'Partiel',unavailable:'Non disponible',recent:'Récente',stale:'À actualiser',unknown:'Non confirmé',editorial:'Éditorial'};
  const rows=(context.availability||[]).map(function(row){return '<div class="fact-row"><div><b>'+esc(row.label)+'</b><small>'+esc(row.detail)+'</small></div><span class="fact-state '+esc(row.state)+'">'+esc(labels[row.state]||'Non confirmé')+'</span></div>';}).join('');
  const teams=(context.teams||[]).map(function(t){return '<div class="fact-team"><b>'+esc(t.name)+'</b><small>'+esc(t.scope==='season_standings'?'Classement de saison':'Résultats récents disponibles')+'</small><dl><div><dt>Matchs</dt><dd>'+number(t.matches,0)+'</dd></div><div><dt>Buts marqués / match</dt><dd>'+number(t.average_scored,2)+'</dd></div><div><dt>Buts encaissés / match</dt><dd>'+number(t.average_conceded,2)+'</dd></div></dl></div>';}).join('');
  return '<section class="data-facts"><h3>Données utilisées</h3><p class="fact-source">Source : '+esc(context.source)+'<br>Récupérées le : '+esc(timestamp(context.retrieved_at))+'</p><p class="fact-inputs">'+esc(context.inputs_used)+'</p><div class="fact-teams">'+teams+'</div>'+rows+'</section>';
 }
 const api={render,number,probability};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AnalysisFacts=api;
})(typeof window!=='undefined'?window:globalThis);
