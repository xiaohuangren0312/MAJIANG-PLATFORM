(()=>{
'use strict';
const {one:$,esc,csrf}=window.HqlUI;
const picker=$('#profile-event');
let generation=0;
async function request(url,body){const multipart=body instanceof FormData;const r=await fetch(url,{cache:'no-store',...(body?{method:'POST',headers:{'X-CSRFToken':csrf(),...(!multipart?{'Content-Type':'application/json'}:{})},body:multipart?body:JSON.stringify(body)}:{})});if(r.status===401){location.href='/login/?next=/coach/profile/';throw Error('请先登录')}if(r.status===413)throw Error('图片过大，请选择较小的图片后重试');let data;try{data=await r.json()}catch(_){throw Error(r.status===403?'登录状态已变化，请刷新页面后重试':'服务暂时无法处理上传，请稍后重试')}if(!r.ok)throw Error(data.error||'操作失败');return data}

function display(current){
 const team=current.teams[0];
 if(team){
  const hero=document.querySelector('.coach-home .team-hero');
  if(hero){
   hero.querySelector('.team-watermark')?.remove();
   if(team.imageUrl){
    const mark=document.createElement('img');
    mark.className='team-watermark';mark.alt='';mark.src=team.imageUrl;
    hero.append(mark);
   }
  }
  $('#team-name').textContent=team.name;$('#team-emblem').innerHTML=`<img src="${esc(team.imageUrl||'/assets/player-default.png')}" alt="${esc(team.name)}队标">`;$('#team-bio').textContent=team.bio||'';
 }
 window.dispatchEvent(new CustomEvent('coach-profile-ready',{detail:current}));
}
function showFailure(message){
 showPageError($('#page-error'),message);
 const content=$('#profile-content');
 if(content)content.textContent='';
}
async function load(){
 const token=++generation,id=picker.value;
 const main=picker.closest('main');
 const panels=main.querySelectorAll('#coach-dashboard,#coach-schedule-content,.coach-columns,.team-hero-actions,#team-emblem,#team-bio');
 panels.forEach(node=>node.hidden=true);
 $('.team-watermark')?.remove();
 $('#team-name').textContent='我的战队';
 $('#team-bio').textContent='';
 $('#team-emblem').replaceChildren();
 showPageError($('#page-error'),'');
 if(!id){showFailure('暂无可编辑的队伍资料');return}
 try {
   const data=await request('/api/coach/profile/'+encodeURIComponent(id)+'/');
   if(token!==generation)return;
   if(data.id!==id)throw Error('赛事已切换，请刷新页面后重试');
   panels.forEach(node=>node.hidden=false);
   display(data);
 }catch(error){
   if(token===generation)throw error;
 }
}
window.CoachTeam=Object.freeze({request,load,display});
picker.onchange=()=>load().catch(e=>showFailure(e.message));
request('/api/coach/profile/').then(({events})=>{
 picker.replaceChildren(...events.map(e=>new Option(e.name,e.id)));
 const requested=new URLSearchParams(location.search).get('event');
 if(events.some(e=>e.id===requested))picker.value=requested;
 return load();
}).catch(e=>showFailure(e.message));
})();
