(function(root){
 function init(){
  const doc=root.document,box=doc.getElementById('homeMotion'),button=doc.getElementById('motionToggle'),home=doc.getElementById('home');
  if(!box||!button||box.dataset.initialized)return;box.dataset.initialized='true';
  let enabled=true,inViewport=true;
  try{enabled=root.localStorage.getItem('pia_home_motion')!=='off';}catch(_){}
  const media=root.matchMedia?root.matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  function sync(){
   const reduced=!!media.matches,active=enabled&&!reduced;
   box.dataset.running=String(active&&!doc.hidden&&home.classList.contains('active')&&inViewport);
   button.disabled=reduced;button.setAttribute('aria-pressed',String(active));
   button.textContent=reduced?'Animation réduite':enabled?'Mettre en pause':'Animer l’accueil';
  }
  button.onclick=function(){enabled=!enabled;try{root.localStorage.setItem('pia_home_motion',enabled?'on':'off');}catch(_){}sync();};
  doc.addEventListener('visibilitychange',sync);
  if(media.addEventListener)media.addEventListener('change',sync);else if(media.addListener)media.addListener(sync);
  if(root.MutationObserver)new root.MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['class']});
  if(root.IntersectionObserver)new root.IntersectionObserver(entries=>{inViewport=!!entries[0].isIntersecting;sync();}).observe(box);
  sync();
 }
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(window);
