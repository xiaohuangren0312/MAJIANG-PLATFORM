// Shared return navigation for both poster templates.
(()=>{const params=new URLSearchParams(location.search),token=params.get('returnContext'),back=document.querySelector('.poster-heading a[href="/manage/"]');if(!back||!token)return;
try{const ctx=JSON.parse(sessionStorage.getItem('hql-poster-return:'+token)||'null');if(!ctx||Date.now()-ctx.at>7200000||ctx.eventId!==params.get('event'))return;
back.href='/manage/?'+new URLSearchParams({event:ctx.eventId,returnContext:token});back.textContent=ctx.opened?'← 返回比分录入':ctx.page==='schedule'?'← 返回赛程':'← 返回赛事管理';
document.addEventListener('click',e=>{const a=e.target.closest('.poster-tabs a');if(!a)return;const url=new URL(a.href,location.href);url.searchParams.set('returnContext',token);a.href=url.href});
}catch(_){} })();
(()=>{
'use strict';
const {byId:$}=window.HqlUI;
const table=v=>/^\d+$/.test(String(v))&&+v>=1&&+v<=26?String.fromCharCode(64+(+v)):String(v);
function options(node,items){node.replaceChildren(...items.map(([value,label])=>new Option(label,value)))}
async function api(url){
 const r=await fetch(url,{cache:'no-store',credentials:'same-origin'});
 let body;try{body=await r.json()}catch{throw Error('无法读取数据，请重新登录后重试')}
 if(!r.ok)throw Error(body.error||'加载失败');return body;
}

function syncTabs(active){
  const selection={event:$('poster-event').value,date:$('poster-day').value};
  if(active==='lineup')selection.match=$('poster-match').value;
  for(const type of ['lineup','daily']){
    const tab=$('tab-'+type);
    tab.href='?'+new URLSearchParams({type,...selection});
    tab.setAttribute('aria-current',type===active?'page':'false');
  }
}
function downloadPNG(blob,filename){
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;
  link.download=filename.replace(/[<>:"/\\|?*]/g,'_');
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
window.PosterWorkspace=Object.freeze({api,options,table,syncTabs,downloadPNG});
})();
