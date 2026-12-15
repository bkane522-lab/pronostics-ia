(function(){
 var state={model:null,league:"",page:1,request:0};
 function esc(x){return escapeHtml(x);}
 function pct(x){return typeof x==='number'&&Number.isFinite(x)?(100*x).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %':'—';}
 function number(x){return typeof x==='number'?x.toFixed(3):'—';}
 function rowHtml(row,generatedAt,hours){
  var p=row.probabilities||[],r=row.result,choice=p.indexOf(Math.max.apply(null,p));
  var valid=Array.isArray(p)&&p.length===3&&p.every(function(x){return typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1;})&&Math.abs(p.reduce(function(a,b){return a+b;},0)-1)<1e-6;
  var validScore=r&&Number.isInteger(r.home)&&Number.isInteger(r.away)&&r.home>=0&&r.away>=0;
  var status=!r?'En attente':r.status==='void'?'Non évalué':!valid||r.status!=='settled'||!validScore?'Invalide':(r.home>r.away?0:r.home===r.away?1:2)===choice?'Réussi':'Échoué';
  var late=!r&&Date.parse(generatedAt)-Date.parse(row.kickoff)>=hours*3600000;
  var score=r&&r.status==='settled'&&validScore?' · '+r.home+'–'+r.away:'';
  return '<article class="ledger-entry"><div class="ledger-entry-head"><b>'+esc(row.home)+' — '+esc(row.away)+'</b><span class="ledger-status '+(status==='Réussi'?'won':status==='Échoué'?'lost':'')+'">'+status+esc(score)+'</span></div><p>'+esc(shortDate(row.kickoff))+' · '+esc(row.league)+'</p><div class="ledger-probs"><span>1 <b>'+pct(p[0])+'</b></span><span>X <b>'+pct(p[1])+'</b></span><span>2 <b>'+pct(p[2])+'</b></span></div><small>Enregistré le '+esc(shortDate(row.recorded_at))+' · Réf. '+esc(row.id)+' / match '+esc(row.fixture_id)+'</small>'+(late?'<p class="ledger-overdue">Résultat non confirmé plus de '+esc(hours)+' h après le coup d’envoi prévu.</p>':'')+(r&&r.reason?'<p>'+esc(r.reason)+'</p>':'')+'</article>';
 }
 function render(data){
  var content=document.getElementById('ledgerContent');
  if(!data.configured){content.innerHTML='<div class="info-box"><b>Registre serveur à activer</b><p>Le stockage du bilan n’est pas encore connecté. Aucun historique local ni résultat de démonstration n’est présenté comme un bilan public.</p></div>';return;}
  var s=data.summary,html='<label class="league-picker"><span>Modèle</span><select id="ledgerModel" aria-label="Version du modèle">'+(data.models||[]).map(function(m){return '<option'+(m===data.model_version?' selected':'')+' value="'+esc(m)+'">'+esc(m)+'</option>';}).join('')+'</select></label>';
  html+='<label class="league-picker"><span>Championnat</span><select id="ledgerLeague" aria-label="Championnat du bilan"><option value="">Tous les championnats</option>'+(data.leagues||[]).map(function(l){return '<option value="'+esc(l)+'"'+(l===data.league?' selected':'')+'>'+esc(l)+'</option>';}).join('')+'</select></label>';
  if(data.report&&!data.truncated)html+='<div class="ledger-export"><button class="action ghost" type="button" id="ledgerExport">Télécharger le CSV</button><small>Toutes les lignes du modèle et du championnat sélectionnés, au-delà de cette page. Probabilités entre 0 et 1 ; dates UTC.</small><p id="ledgerExportStatus" role="status" aria-live="polite"></p></div>';
  if(data.truncated){html+='<div class="info-box responsible">Le registre dépasse la capacité de cette version. Les statistiques sont suspendues pour éviter un bilan partiel.</div>';}
  else if(s){
   html+='<div class="ledger-kpis"><div><b>'+s.evaluated+'</b><span>matchs évalués</span></div><div><b>'+pct(s.accuracy)+'</b><span>réussite 1X2</span></div><div><b>'+s.pending+'</b><span>en attente</span></div><div><b>'+s.void+'</b><span>non évalués</span></div></div>';
   html+='<p class="v10-muted">'+(s.evaluated?'Résultats descriptifs sur '+s.evaluated+' match(s). Ils ne prouvent pas une performance future ni une rentabilité.':'Le suivi commence maintenant. Aucun taux de réussite n’est calculé avant le premier résultat confirmé.')+'</p>';
   if(s.invalid)html+='<div class="info-box responsible">'+s.invalid+' entrée(s) invalide(s), exclue(s) et signalée(s).</div>';
   if(data.report){
    var info=data.report;
    html+='<section class="ledger-health"><h3>Suivi des résultats</h3><p>'+(info.latest_result_observed_at?'Dernier résultat enregistré dans cette sélection : '+esc(shortDate(info.latest_result_observed_at))+'.':'Aucun résultat enregistré dans cette sélection.')+'</p><p>Cette date ne prouve pas l’exécution du cron.</p>'+(info.overdue_count?'<p class="ledger-overdue">'+esc(info.overdue_count)+' estimation(s) sans résultat confirmé plus de '+esc(info.overdue_hours)+' h après le coup d’envoi prévu. Une vérification est nécessaire ; un report de match ou un retard du fournisseur reste possible.</p>':'<p>Aucune attente supérieure à '+esc(info.overdue_hours)+' h dans cette sélection.</p>')+'</section>';
    html+='<details class="ledger-method"><summary>Bilan par championnat</summary><p>Même sélection de modèle et de championnat que les compteurs. Les taux décrivent cet échantillon ; ils ne prouvent pas une performance future.</p><div class="ledger-league-grid">'+(info.leagues||[]).map(function(l){return '<article class="ledger-league-card"><h4>'+esc(l.league)+'</h4><p>'+esc(l.evaluated)+' évalués · '+esc(l.pending)+' en attente · '+esc(l.void)+' non évalués · '+esc(l.invalid)+' invalides</p><p>'+esc(l.correct)+' réussites · '+esc(l.evaluated-l.correct)+' échecs · '+pct(l.accuracy)+'</p><p>Brier : '+number(l.brier)+' · référence : '+number(l.baseline_brier)+'</p></article>';}).join('')+'</div></details>';
    html+='<details class="ledger-method"><summary>Suivi des probabilités 1 / X / 2</summary><p>Chaque match évalué contribue une fois à chaque issue : les effectifs des trois tableaux ne représentent pas des matchs différents. Les fréquences observées ne sont pas un recalibrage du modèle.</p>'+(info.outcome_calibration||[]).map(function(group){return '<h4>Issue '+esc(group.outcome)+'</h4>'+(!group.bins.length?'<p>Aucun résultat évalué.</p>':'<div class="ledger-table-scroll"><table><thead><tr><th>Probabilité estimée</th><th>Matchs</th><th>Moyenne</th><th>Fréquence observée</th></tr></thead><tbody>'+group.bins.map(function(b){return '<tr><td>'+pct(b.from)+' à '+pct(b.to)+(b.to===1?' inclus':' exclu')+'</td><td>'+esc(b.count)+'</td><td>'+pct(b.mean_probability)+'</td><td>'+pct(b.observed_frequency)+'</td></tr>';}).join('')+'</tbody></table></div>');}).join('')+'</details>';
   }
   html+='<details class="ledger-method"><summary>Qualité des probabilités et méthode</summary><p>Le score de Brier compare les probabilités 1/X/2 au résultat. Plus il est bas, mieux c’est. Référence : 1/3 pour chaque issue, sur les mêmes matchs.</p><table><thead><tr><th>Mesure</th><th>Modèle</th><th>Référence</th></tr></thead><tbody><tr><td>Brier · de 0 à 2</td><td>'+number(s.brier)+'</td><td>'+number(s.baseline_brier)+'</td></tr><tr><td>Log loss · plus bas = mieux</td><td>'+number(s.log_loss)+'</td><td>'+number(s.baseline_log_loss)+'</td></tr></tbody></table>';
   if(s.calibration&&s.calibration.length){html+='<h4>Suivi de l’issue la plus probable</h4><table><thead><tr><th>Matchs</th><th>Estimation moyenne</th><th>Réussite observée</th></tr></thead><tbody>'+s.calibration.map(function(b){return '<tr><td>'+b.count+'</td><td>'+pct(b.mean_probability)+'</td><td>'+pct(b.observed_accuracy)+'</td></tr>';}).join('')+'</tbody></table>';}
   html+='<p>Modèle Poisson sur les moyennes de buts, sans avantage domicile appris ni compositions confirmées. Minimum 5 matchs joués par équipe. Probabilités non calibrées.</p><p>1X2 : résultat à la fin du temps réglementaire, temps additionnel inclus, hors prolongation et tirs au but. En cas d’égalité des probabilités, priorité à 1, puis X, puis 2.</p><p>'+esc(data.selection)+'</p><p>Le registre est administré par l’éditeur du service : il n’est pas une certification indépendante. Les changements de modèle sont séparés par version.</p></details>';
  }
  html+='<div class="ledger-entries">'+(data.entries||[]).map(function(row){return rowHtml(row,data.generated_at,data.report?data.report.overdue_hours:36);}).join('')+'</div>';
  if(!data.entries.length)html+='<div class="info-box">Aucun pronostic enregistré pour cette version du modèle.</div>';
  if(data.pages>1)html+='<div class="ledger-pagination"><button type="button" class="action ghost" id="ledgerPrevious"'+(data.page<=1?' disabled':'')+'>Précédent</button><span>'+data.page+' / '+data.pages+'</span><button type="button" class="action ghost" id="ledgerNext"'+(data.page>=data.pages?' disabled':'')+'>Suivant</button></div>';
  html+='<p class="v10-muted">Bilan chargé le '+esc(shortDate(data.generated_at))+'. Les résultats sont vérifiés par une tâche serveur quotidienne ; une rencontre terminée peut rester en attente jusqu’à cette vérification.</p>';
  content.innerHTML=html;
  document.getElementById('ledgerModel').onchange=function(){load(this.value,1,'');};
  document.getElementById('ledgerLeague').onchange=function(){load(state.model,1,this.value);};
  var exportButton=document.getElementById('ledgerExport');if(exportButton)exportButton.onclick=function(){downloadCSV(data,exportButton);};
  var prev=document.getElementById('ledgerPrevious'),next=document.getElementById('ledgerNext');
  if(prev)prev.onclick=function(){load(state.model,state.page-1);};if(next)next.onclick=function(){load(state.model,state.page+1);};
 }
 function downloadCSV(data,button){
  var status=document.getElementById('ledgerExportStatus');button.disabled=true;status.textContent='Préparation du fichier…';
  var query=new URLSearchParams({model:data.model_version,format:'csv'});if(data.league)query.set('league',data.league);
  return fetch('/api/ledger?'+query,{cache:'no-store',signal:AbortSignal.timeout(30000)}).then(function(r){
   if(!r.ok||!r.headers||!(r.headers.get('content-type')||'').includes('text/csv'))throw new Error('incomplete');return r.blob();
  }).then(function(blob){var url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='pronostics-'+data.model_version+(data.league?'-'+data.league:'')+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);status.textContent='Fichier préparé. Le téléchargement est confié au navigateur.';}).catch(function(){status.textContent='Export indisponible : aucun fichier partiel n’a été téléchargé. Actualise puis réessaie.';}).finally(function(){button.disabled=false;});
 }
 function load(model,page,league){
  state.model=model||state.model;state.page=page||1;if(league!==undefined)state.league=league;
  var request=++state.request,content=document.getElementById('ledgerContent');if(!content)return;
  content.innerHTML='<div class="info-box" role="status">Chargement du bilan serveur…</div>';
  var query=new URLSearchParams({page:String(state.page)});if(state.model)query.set('model',state.model);if(state.league)query.set('league',state.league);
  return fetch('/api/ledger?'+query,{cache:'no-store',signal:AbortSignal.timeout(20000)}).then(function(r){if(!r.ok)throw new Error('unavailable');return r.json();}).then(function(data){if(request!==state.request)return;state.model=data.model_version||state.model;state.league=data.league||"";render(data);}).catch(function(){if(request!==state.request)return;content.innerHTML='<div class="info-box responsible">Bilan serveur indisponible. Actualise pour réessayer ; aucun résultat local ne le remplace.</div>';});
 }
 function receipt(data){
  var receipt=data.ledger;if(!receipt)return '';
  var message={recorded:'Première estimation enregistrée le '+shortDate(receipt.recorded_at)+'. Le bilan conserve cette première version, même si les estimations consultées évoluent.',
   not_configured:'Registre public non activé : cette analyse n’a pas été enregistrée côté serveur.',
   unavailable:'Enregistrement serveur non confirmé : cette analyse n’est pas annoncée comme archivée.',
   too_late:'Analyse trop proche du coup d’envoi ou match commencé : aucun nouvel enregistrement public.',
   stale_source:'Fraîcheur des données non confirmée pour enregistrer ce pronostic.',
   not_eligible:'Analyse non admissible au bilan : rencontre officielle future et minimum 5 matchs par équipe requis.'}[receipt.state]||'Enregistrement non confirmé.';
  return '<div class="info-box ledger-receipt">'+esc(message)+(receipt.state==='recorded'?'<br><button class="action ghost" type="button" data-page="ledger">Voir le bilan public</button>':'')+'</div>';
 }
 window.PublicLedger={load:load,render:render,receipt:receipt};
 document.addEventListener('DOMContentLoaded',function(){var button=document.getElementById('ledgerRefresh');if(button)button.onclick=function(){load(state.model,state.page);};});
})();
