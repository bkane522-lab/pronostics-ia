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
 var view=null,query='',openStates=new Map(),favoriteMemory=[],favoriteLoaded=false;
 function normalized(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
 function favorites(){if(favoriteLoaded)return favoriteMemory;favoriteLoaded=true;try{const value=JSON.parse(root.localStorage.getItem('pia_favorite_leagues_v196')||'[]');favoriteMemory=Array.isArray(value)?value.filter(x=>typeof x==='string').slice(0,30):[];return favoriteMemory;}catch(_){return favoriteMemory;}}
 function saveFavorites(value){favoriteLoaded=true;favoriteMemory=value;try{root.localStorage.setItem('pia_favorite_leagues_v196',JSON.stringify(value));}catch(_){}}

 function mount(container,data,cached,onAnalyze,onLeague){
  container.querySelectorAll('details[data-overview-key]').forEach(el=>openStates.set(el.getAttribute('data-overview-key'),el.open));
  const active=container.ownerDocument.activeElement,wasSearch=active&&active.hasAttribute('data-overview-search'),caret=wasSearch?active.selectionStart:null;
  const now=Date.now(),sets=partitions(data,now),pins=favorites().filter(slug=>(data.leagues||[]).some(l=>l.slug===slug));
  const current=view|| (sets.today.length?'today':sets.upcoming.length?'upcoming':sets.results.length?'results':'today');
  const labels={today:"Aujourd’hui",upcoming:'À venir',results:'Résultats'};
  const rows=sets[current].filter(r=>!query||normalized(r.home+' '+r.away+' '+r.league_label).includes(normalized(query))),groups=new Map();rows.forEach(r=>{if(!groups.has(r.league))groups.set(r.league,{label:r.league_label,rows:[]});groups.get(r.league).rows.push(r);});
  let html='<div class="overview-heading"><h2>Le football en un regard</h2><p>Tous les championnats suivis · heures locales</p></div><div class="overview-tabs" role="group" aria-label="Période des rencontres">'+Object.keys(labels).map(k=>'<button type="button" data-overview-view="'+k+'" aria-pressed="'+(current===k)+'">'+labels[k]+' <span>'+sets[k].length+'</span></button>').join('')+'</div>';
  html+='<label class="overview-search"><span>Rechercher une équipe ou un championnat</span><input type="search" data-overview-search placeholder="Ex. Marseille, Arsenal…" value="'+esc(query)+'" maxlength="80" autocomplete="off"></label><p class="overview-count">'+rows.length+' rencontre(s) affichée(s) · '+groups.size+' compétition(s). Les étoiles placent tes favoris en premier.</p>';
  if(query)html+='<button class="overview-clear" type="button" data-overview-clear>Effacer la recherche</button>';
  if(cached)html+='<p class="info-box">Copie enregistrée : résultats potentiellement anciens. Actualise pour ouvrir une rencontre.</p>';
  if(!rows.length&&query)html+='<p class="info-box">Aucune rencontre pour « '+esc(query)+' » dans cet onglet. Essaie une autre période ou efface la recherche.</p>';
  if(!rows.length&&!query)html+='<p class="info-box">Aucune rencontre renvoyée '+(current==='today'?"aujourd’hui":current==='upcoming'?'dans les prochains jours':'dans les derniers jours')+'. Consulte un autre onglet ou choisis un championnat pour son calendrier complet.</p>';
  let i=0;[...groups].sort(([a],[b])=>Number(pins.includes(b))-Number(pins.includes(a))).forEach(([slug,g])=>{
   const key=current+':'+slug,initial=current==='today'||i++<2,opened=openStates.has(key)?openStates.get(key):initial;
   html+='<details data-overview-key="'+esc(key)+'" class="overview-league"'+(opened?' open':'')+'><summary><span>'+esc(g.label||slug)+'</span><span>'+g.rows.length+' match'+(g.rows.length>1?'s':'')+'</span></summary><button class="overview-favorite" type="button" data-overview-pin="'+esc(slug)+'" aria-pressed="'+pins.includes(slug)+'" aria-label="'+(pins.includes(slug)?'Retirer des favoris : ':'Ajouter aux favoris : ')+esc(g.label||slug)+'">'+(pins.includes(slug)?'★ Favori':'☆ Favori')+'</button><div class="overview-matches">'+g.rows.slice(0,3).map(r=>card(r,cached,now)).join('')+'</div>';
   if(g.rows.length>3)html+='<details data-overview-key="'+esc(key+':more')+'" class="overview-more"'+(openStates.get(key+':more')?' open':'')+'><summary>Autres rencontres ('+(g.rows.length-3)+')</summary><div class="overview-matches">'+g.rows.slice(3).map(r=>card(r,cached,now)).join('')+'</div></details>';
   html+='<button type="button" class="overview-league-link" data-overview-league="'+esc(slug)+'">Ouvrir ce championnat →</button></details>';
  });
  html+='<details data-overview-key="coverage" class="overview-coverage"'+(openStates.get('coverage')?' open':'')+'><summary>Période et compétitions</summary><p>'+esc(data.coverage_note)+'</p><p>Période du flux : '+esc(data.period&&data.period.date_from)+' inclus au '+esc(data.period&&data.period.date_to_exclusive)+' exclu (UTC).</p><p>Catalogue selon ton accès fournisseur. Les compétitions non incluses nécessitent un accès adapté. Pour les rencontres plus éloignées et les classements, choisis un championnat.</p><div>'+ (data.leagues||[]).map(l=>'<button type="button" data-overview-league="'+esc(l.slug)+'"'+(l.available===false?' disabled':'')+'>'+esc(l.label)+(l.available===false?' · non inclus':l.available===null?' · accès à vérifier':'')+'</button>').join('')+'</div></details>';
  // Keep the search input attached while typing, so the mobile keyboard and caret survive refreshes.
  const existingSearch=container.querySelector('.overview-search');
  if(existingSearch){
   const next=container.ownerDocument.createElement('div');next.innerHTML=html;
   const marker=next.querySelector('.overview-search'),before=[],after=[];let passed=false;
   Array.from(next.childNodes).forEach(node=>{if(node===marker){passed=true;return;}(passed?after:before).push(node);});
   while(existingSearch.previousSibling)existingSearch.previousSibling.remove();
   while(existingSearch.nextSibling)existingSearch.nextSibling.remove();
   before.forEach(node=>container.insertBefore(node,existingSearch));after.forEach(node=>container.appendChild(node));
   const input=existingSearch.querySelector('input');if(input.value!==query)input.value=query;
  }else container.innerHTML=html;
  if(wasSearch){const input=container.querySelector('[data-overview-search]');input.focus({preventScroll:true});if(caret!==null)try{input.setSelectionRange(caret,caret);}catch(_){}}
  container.oninput=function(e){if(!e.target.hasAttribute('data-overview-search'))return;query=e.target.value.slice(0,80);mount(container,data,cached,onAnalyze,onLeague);};
  container.onclick=function(e){
   const b=e.target.closest('button');if(!b||b.disabled)return;
   if(b.hasAttribute('data-overview-pin')){const slug=b.getAttribute('data-overview-pin');saveFavorites(pins.includes(slug)?pins.filter(x=>x!==slug):pins.concat(slug));mount(container,data,cached,onAnalyze,onLeague);}
   else if(b.hasAttribute('data-overview-clear')){query='';mount(container,data,cached,onAnalyze,onLeague);}
   else if(b.hasAttribute('data-overview-view')){view=b.getAttribute('data-overview-view');mount(container,data,cached,onAnalyze,onLeague);}
   else if(b.hasAttribute('data-overview-league'))onLeague(b.getAttribute('data-overview-league'));
   else if(b.hasAttribute('data-overview-match'))onAnalyze(b.getAttribute('data-overview-match'),b.getAttribute('data-fixture-id'),b.getAttribute('data-league'));
  };
 }
 const api={partitions,mount};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.OverviewUI=api;
})(typeof window!=='undefined'?window:globalThis);
