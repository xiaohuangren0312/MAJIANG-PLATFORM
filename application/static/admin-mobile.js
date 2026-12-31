(()=>{
 const mq=matchMedia('(max-width:900px)'),header=$('.manage-header'),drawer=$('#mobile-menu'),tools=$('#mobile-tools');
 const select=$('#events'),label=select.parentElement,aside=label.parentElement,account=$('.manage-account .account-menu');
 const open=document.createElement('button');
 open.id='mobile-open';open.type='button';open.setAttribute('aria-label','打开管理菜单');open.setAttribute('aria-controls',drawer.id);
 open.innerHTML=tools.lastElementChild.querySelector('svg').outerHTML;
 header.prepend(open);
 const more=tools.lastElementChild;
 function expand(value){for(const el of [more,open])el.setAttribute('aria-expanded',String(value))}
 function layout(){
  if(mq.matches){
   open.after(select);select.setAttribute('aria-label','当前赛事');
   $('#mobile-links').append($('#nav'),$('.workspace-links'));
   if($('#current-role'))$('#nav').before($('#current-role'));
   if(account)$('#mobile-user').append(account);
  }else{
   drawer.close();label.append(select);aside.append($('#nav'),$('.workspace-links'));
   if($('#current-role'))$('#nav').before($('#current-role'));
   if(account)$('.manage-account').append(account);
  }
  expand(drawer.open);
 }
 function show(){drawer.showModal();drawer.scrollTop=0;expand(true)}
 open.onclick=more.onclick=show;
 drawer.querySelector('button').onclick=()=>drawer.close();
 drawer.addEventListener('close',()=>expand(false));
 drawer.addEventListener('click',e=>{
  if(e.target.closest('a,[data-page]')||e.clientX>drawer.getBoundingClientRect().right)drawer.close();
 });
 for(const name of ['dashboard','schedule'])tools.querySelector('[data-tool='+name+']').onclick=()=>document.querySelector('#nav [data-page='+name+']')?.click();
 const score=tools.querySelector('[data-tool=score]');
 score.onclick=async()=>{
  const current=event;
  const mod=await import('/assets/feature-dashboard.js?v=p2work');
  if(current===event&&can('score'))mod.openScorePicker();
 };
 function update(){
  score.hidden=!can('score');
  tools.querySelector('[data-tool=schedule]').hidden=!event;
  const active=page==='schedule'&&opened?'score':page;
  for(const b of tools.children){
   if(b.dataset.tool===active||(b===more&&!['dashboard','schedule','score'].includes(active)))b.setAttribute('aria-current','page');
   else b.removeAttribute('aria-current');
  }
 }
 new MutationObserver(update).observe($('#nav'),{childList:true});
 mq.addEventListener('change',layout);layout();update();
})();
