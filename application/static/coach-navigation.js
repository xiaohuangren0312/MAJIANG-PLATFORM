(()=>{
const paths=['<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3Z"/>','<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v4H9zM9 12h6M9 16h6"/>','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 14h2M14 14h2"/>','<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'];
document.querySelectorAll('.coach-main-nav a').forEach((a,i)=>a.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[i]+'</svg>'));
const query=id=>'?'+new URLSearchParams({event:id});
function links(id){document.querySelectorAll('.coach-main-nav a').forEach(a=>{a.href=new URL(a.href).pathname+query(id)})}
const eventSelect=document.querySelector('#lineup-event');eventSelect?.addEventListener('change',()=>queueMicrotask(()=>{if(eventSelect.value)links(eventSelect.value)}));
window.addEventListener('coach-event-selected',e=>links(e.detail));
const requested=new URLSearchParams(location.search).get('event');if(requested)links(requested);
window.addEventListener('coach-profile-ready',e=>links(e.detail.id));
let publicPromise;
window.CoachNavigation=Object.freeze({
  query,
  calendar:paths[2],
  publicData(){
    publicPromise ??= fetch('/data.json')
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .catch(error=>{publicPromise=null;throw error});
    return publicPromise;
  }
});
})();
