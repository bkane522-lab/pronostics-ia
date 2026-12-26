(function(root){
 function esc(x){return String(x===null||x===undefined?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');}
 function known(value){return typeof value==='number'&&Number.isFinite(value);}
 function number(value,digits){return known(value)?value.toLocaleString('fr-FR',{maximumFractionDigits:digits===undefined?1:digits}):'Non disponible';}
 function probability(value){return known(value)&&value>=0&&value<=100?number(value)+' %':'Non disponible';}
 function timestamp(value){return value && Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('fr-FR'):'Non disponible';}
 function evidenceHtml(data){
  if(!data)return '';
  function metric(label,value){return '<div><dt>'+esc(label)+'</dt><dd>'+esc(number(value,2))+'</dd></div>';}
  function split(label,stats){
   if(!stats||!stats.matches)return '<div class="evidence-split"><b>'+esc(label)+'</b><p>Aucun résultat admissible reçu.</p></div>';
   return '<div class="evidence-split"><b>'+esc(label)+'</b><dl>'+metric('Matchs reçus',stats.matches)+metric('Victoires',stats.wins)+metric('Nuls',stats.draws)+metric('Défaites',stats.losses)+metric('Buts marqués / match',stats.average_scored)+metric('Buts encaissés / match',stats.average_conceded)+metric('Points / match',stats.points_per_match)+'</dl></div>';
  }
  return '<details class="evidence-panel"><summary>Forme récente et domicile / extérieur</summary><p class="fact-inputs">'+esc(data.note)+'</p><p class="fact-source">Résultats récupérés le : '+esc(timestamp(data.retrieved_at))+'<br>Rencontres antérieures au : '+esc(timestamp(data.as_of))+'</p>'+(data.teams||[]).map(function(team){
   const recent=team.recent||{},n=recent.matches||0;
   const form=(team.recent_matches||[]).map(function(m){return '<span class="evidence-form '+esc(m.outcome)+'" title="'+esc(timestamp(m.date)+' · '+m.opponent+' · '+m.gf+'–'+m.ga)+'">'+esc(m.outcome)+'</span>';}).join('');
   return '<article class="evidence-team"><h4>'+esc(team.name)+'</h4><p>Forme sur '+esc(n)+' match(s) reçu(s) · V : victoire, N : nul, D : défaite.</p><div class="evidence-form-row">'+(form||'<span>Non disponible</span>')+'</div><div class="evidence-splits">'+split('À domicile',team.home)+split('À l’extérieur',team.away)+'</div>'+(n?'<p class="evidence-frequencies">Sur ces '+esc(n)+' derniers matchs : les deux équipes ont marqué '+esc(recent.btts_count)+' fois ; au moins 3 buts ont été inscrits '+esc(recent.over_25_count)+' fois ; '+esc(recent.clean_sheets)+' match(s) sans but encaissé.</p>':'')+'<details class="evidence-matches"><summary>Voir les derniers résultats reçus</summary>'+(team.recent_matches||[]).map(function(m){return '<p>'+esc(timestamp(m.date))+' · '+esc(m.venue==='home'?'Domicile':'Extérieur')+' · '+esc(m.opponent)+' · <b>'+esc(m.gf+'–'+m.ga)+'</b></p>';}).join('')+'</details></article>';
  }).join('')+(data.excluded_finished_rows?'<p class="fact-inputs">'+esc(data.excluded_finished_rows)+' ligne(s) achevée(s) exclue(s) du flux : date, identifiant, doublon ou score réglementaire non admissible.</p>':'')+'</details>';
 }
 function render(context){
  if(!context)return '<div class="info-box">Les informations sur les données utilisées ne sont pas disponibles pour cette analyse.</div>';
  const labels={available:'Disponible',limited:'Partiel',unavailable:'Non disponible',recent:'Récente',stale:'À actualiser',unknown:'Non confirmé',editorial:'Éditorial'};
  const rows=(context.availability||[]).map(function(row){return '<div class="fact-row"><div><b>'+esc(row.label)+'</b><small>'+esc(row.detail)+'</small></div><span class="fact-state '+esc(row.state)+'">'+esc(labels[row.state]||'Non confirmé')+'</span></div>';}).join('');
  const teams=(context.teams||[]).map(function(t){return '<div class="fact-team"><b>'+esc(t.name)+'</b><small>'+esc(t.scope==='season_standings'?'Classement de saison':'Résultats récents disponibles')+'</small><dl><div><dt>Matchs</dt><dd>'+number(t.matches,0)+'</dd></div><div><dt>Buts marqués / match</dt><dd>'+number(t.average_scored,2)+'</dd></div><div><dt>Buts encaissés / match</dt><dd>'+number(t.average_conceded,2)+'</dd></div></dl></div>';}).join('');
  return '<section class="data-facts"><h3>Données utilisées</h3><p class="fact-source">Source : '+esc(context.source)+'<br>Récupérées le : '+esc(timestamp(context.retrieved_at))+'</p><p class="fact-inputs">'+esc(context.inputs_used)+'</p><div class="fact-teams">'+teams+'</div>'+rows+evidenceHtml(context.evidence)+'</section>';
 }
 const api={render,number,probability};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AnalysisFacts=api;
})(typeof window!=='undefined'?window:globalThis);
