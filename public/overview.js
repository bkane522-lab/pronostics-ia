(function(root){
 function esc(x){return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
 function day(value,zone){const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);}
 function partitions(data,now,zone){
  now=now===undefined?Date.now():now;const today=day(now,zone);
  const rows=(data.fixtures||[]).filter(r=>Number.isFinite(Date.parse(r.date)));
  return {today:rows.filter(r=>day(r.date,zone)===today).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)),
   upcoming:rows.filter(r=>['TIMED','SCHEDULED'].includes(r.status)&&Date.parse(r.date)>now).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)),
   results:rows.filter(r=>r.status==='FINISHED').sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))};
 }
 function score(n){return Number.isInteger(n)&&n>=0?String(n):'—';}
 function card(row,cached,now){
  const future=['TIMED','SCHEDULED'].includes(row.status)&&Date.parse(row.date)>now;
  const finished=row.status==='FINISHED';
  const status=finished?'Terminé':['IN_PLAY','PAUSED'].includes(row.status)?'En cours · différé':row.status==='POSTPONED'?'Reporté':['SUSPENDED','CANCELLED'].includes(row.status)?'Suspendu / annulé':future?'À venir':'Statut à confirmer';
  const date=new Date(row.date).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  return '<article class="overview-match"><div class="overview-meta"><span>'+esc(date)+'</span><span>'+status+'</span></div><div class="overview-team"><b>'+esc(row.home)+'</b><strong>'+(!future?score(row.hg):'–')+'</strong></div><div class="overview-team"><b>'+esc(row.away)+'</b><strong>'+(!future?score(row.ag):'–')+'</strong></div>'+((future||finished)?'<button class="overview-open" type="button" data-overview-match="'+esc(row.home+' vs '+row.away)+'" data-fixture-id="'+esc(row.fixture_id)+'" data-league="'+esc(row.league)+'"'+(cached?' disabled':'')+'>'+(finished?'Consulter le résultat':'Voir l’analyse →')+'</button>':'')+'</article>';
 }
 var view=null;
 function mount(container,data,cached,onAnalyze,onLeague){
  const now=Date.now(),sets=partitions(data,now);
  const current=view|| (sets.today.length?'today':sets.upcoming.length?'upcoming':sets.results.length?'results':'today');
  const labels={today:"Aujourd’hui",upcoming:'À venir',results:'Résultats'};
  const rows=sets[current],groups=new Map();rows.forEach(r=>{if(!groups.has(r.league))groups.set(r.league,{label:r.league_label,rows:[]});groups.get(r.league).rows.push(r);});
  let html='<div class="overview-heading"><h2>Le football en un regard</h2><p>Tous les championnats suivis · heures locales</p></div><div class="overview-tabs" role="group" aria-label="Période des rencontres">'+Object.keys(labels).map(k=>'<button type="button" data-overview-view="'+k+'" aria-pressed="'+(current===k)+'">'+labels[k]+' <span>'+sets[k].length+'</span></button>').join('')+'</div>';
  if(cached)html+='<p class="info-box">Copie enregistrée : résultats potentiellement anciens. Actualise pour ouvrir une rencontre.</p>';
  if(!rows.length)html+='<p class="info-box">Aucune rencontre renvoyée '+(current==='today'?"aujourd’hui":current==='upcoming'?'dans les prochains jours':'dans les derniers jours')+'. Consulte un autre onglet ou choisis un championnat pour son calendrier complet.</p>';
  let i=0;groups.forEach((g,slug)=>{
   html+='<details class="overview-league"'+(current==='today'||i++<2?' open':'')+'><summary><span>'+esc(g.label||slug)+'</span><span>'+g.rows.length+' match'+(g.rows.length>1?'s':'')+'</span></summary><div class="overview-matches">'+g.rows.slice(0,3).map(r=>card(r,cached,now)).join('')+'</div>';
   if(g.rows.length>3)html+='<details class="overview-more"><summary>Autres rencontres ('+(g.rows.length-3)+')</summary><div class="overview-matches">'+g.rows.slice(3).map(r=>card(r,cached,now)).join('')+'</div></details>';
   html+='<button type="button" class="overview-league-link" data-overview-league="'+esc(slug)+'">Ouvrir ce championnat →</button></details>';
  });
  html+='<details class="overview-coverage"><summary>Période et compétitions</summary><p>'+esc(data.coverage_note)+'</p><p>Période du flux : '+esc(data.period&&data.period.date_from)+' inclus au '+esc(data.period&&data.period.date_to_exclusive)+' exclu (UTC).</p><p>Pour les rencontres plus éloignées et les classements, choisis un championnat.</p><div>'+ (data.leagues||[]).map(l=>'<button type="button" data-overview-league="'+esc(l.slug)+'">'+esc(l.label)+'</button>').join('')+'</div></details>';
  container.innerHTML=html;
  container.onclick=function(e){
   const b=e.target.closest('button');if(!b||b.disabled)return;
   if(b.hasAttribute('data-overview-view')){view=b.getAttribute('data-overview-view');mount(container,data,cached,onAnalyze,onLeague);}
   else if(b.hasAttribute('data-overview-league'))onLeague(b.getAttribute('data-overview-league'));
   else if(b.hasAttribute('data-overview-match'))onAnalyze(b.getAttribute('data-overview-match'),b.getAttribute('data-fixture-id'),b.getAttribute('data-league'));
  };
 }
 const api={partitions,mount};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.OverviewUI=api;
})(typeof window!=='undefined'?window:globalThis);
