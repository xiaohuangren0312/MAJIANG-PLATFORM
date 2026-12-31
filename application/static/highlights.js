/* Homepage highlights play inside their original cards. */
(() => {
 let dispose=()=>{};
 window.highlightMediaInUse=()=>Array.from(document.querySelectorAll('.event-highlights video')).some(video=>!video.ended&&!video.error);
 window.renderHighlights=()=>{
  dispose();
  if(route!=='home'||!tournament?.highlights?.length)return;
  const items=tournament.highlights;
  const section=document.createElement('section');section.className='event-highlights';
  const heading=document.createElement('div');heading.className='section-head';
  const title=document.createElement('h2');title.textContent='赛事名场面';
  const all=document.createElement('button');all.type='button';all.className='highlight-link';all.textContent='查看全部 →';all.hidden=items.length<2;
  all.setAttribute('aria-expanded','false');heading.append(title,all);
  const stage=document.createElement('div');stage.className='highlight-stage';
  const controls=document.createElement('div');controls.className='highlight-carousel-controls';
  const previous=document.createElement('button'),next=document.createElement('button'),counter=document.createElement('span');
  previous.type=next.type='button';previous.textContent='‹';next.textContent='›';
  previous.setAttribute('aria-label','上一个名场面');next.setAttribute('aria-label','下一个名场面');
  counter.setAttribute('aria-live','off');controls.append(previous,counter,next);controls.hidden=items.length<2;
  section.append(heading,stage,controls);document.querySelector('#content').append(section);
  let index=0,timer=null,expanded=false,disposed=false;
  function schedule(){
   clearTimeout(timer);
   if(!window.HQL_LAYOUT_PREVIEW&&!disposed&&items.length>1&&!document.hidden&&!expanded&&!window.highlightMediaInUse())
    timer=setTimeout(()=>select(index+1),30000);
  }
  function stopMedia(){
   stage.querySelectorAll('video').forEach(video=>{video.pause();video.removeAttribute('src');video.load()});
  }
  function card(item,compact=false){
   const videoItem=item.kind==='video';
   const article=document.createElement('article');article.className='highlight-card'+(compact?' highlight-compact':'');
   const cover=document.createElement(videoItem?'button':'div');cover.className='highlight-cover';
   if(videoItem){cover.type='button';cover.setAttribute('aria-label','播放视频：'+item.title)}
   const image=document.createElement('img');image.src=item.poster;image.alt=item.title;image.loading='lazy';cover.append(image);
   const copy=document.createElement('div');copy.className='highlight-copy';
   const kind=document.createElement('small');kind.textContent=videoItem?'比赛视频':'比赛截图';
   const name=document.createElement('h3');name.textContent=item.title;
   const description=document.createElement('p');description.className='highlight-description';description.textContent=item.description||'';description.hidden=!item.description;
   copy.append(kind,name,description);article.append(cover,copy);
   if(videoItem){
    const play=document.createElement('span');play.className='highlight-play';play.textContent='▶';play.setAttribute('aria-hidden','true');cover.append(play);
    const length=document.createElement('span');length.className='highlight-duration';
    const seconds=Math.floor(item.duration||0);length.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');cover.append(length);
    const action=document.createElement('button');action.type='button';action.className='highlight-link';action.textContent='播放视频 ▶';copy.append(action);
    function start(){
     clearTimeout(timer);
     section.querySelectorAll('video').forEach(video=>video.pause());
     const holder=document.createElement('div');holder.className='highlight-cover highlight-player';
     const video=document.createElement('video');video.controls=true;video.playsInline=true;video.preload='metadata';video.poster=item.poster;video.src=item.url;video.setAttribute('aria-label',item.title);
     const error=document.createElement('p');error.hidden=true;error.setAttribute('role','status');
     video.onplay=()=>{section.querySelectorAll('video').forEach(other=>{if(other!==video)other.pause()});schedule()};
     video.onended=schedule;
     video.onerror=()=>{error.hidden=false;error.textContent='视频暂时无法加载，请重新播放。';action.hidden=false;action.textContent='重新播放';schedule()};
     action.hidden=true;holder.append(video);cover.replaceWith(holder);
     action.onclick=()=>{holder.replaceWith(cover);start()};
     copy.append(error);video.focus();video.play().catch(()=>{});
    }
    cover.onclick=start;action.onclick=start;
   }
   return article;
  }
  function draw(){
   clearTimeout(timer);stopMedia();stage.replaceChildren();
   stage.classList.toggle('highlight-gallery',expanded);
   if(expanded)items.forEach(item=>stage.append(card(item,true)));
   else stage.append(card(items[index]));
   controls.hidden=expanded||items.length<2;
   all.textContent=expanded?'收起列表 ↑':'查看全部 →';all.setAttribute('aria-expanded',String(expanded));
   counter.textContent=(index+1)+' / '+items.length;schedule();
  }
  function select(n){index=(n+items.length)%items.length;draw()}
  previous.onclick=()=>select(index-1);next.onclick=()=>select(index+1);
  all.onclick=()=>{expanded=!expanded;draw()};
  const visibility=()=>schedule();document.addEventListener('visibilitychange',visibility);
  dispose=()=>{disposed=true;clearTimeout(timer);document.removeEventListener('visibilitychange',visibility);stopMedia();section.remove()};
  draw();
 };
})();
