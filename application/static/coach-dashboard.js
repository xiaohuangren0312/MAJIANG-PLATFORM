(()=>{
const {esc,byId}=window.HqlUI;
const {query,publicData}=window.CoachNavigation;
let current=null;
let lineup=null,homeVersion=0;
const calendar='<svg viewBox="0 0 24 24" aria-hidden="true">'+window.CoachNavigation.calendar+'</svg>';
function drawHome(){
 if(!current||!document.body.classList.contains('coach-home'))return;
 const host=document.querySelector('#coach-dashboard');if(!host)return;
 const data=lineup;
 const next=data?.nextMatchDay,rows=next?data.rows.filter(r=>r.date===next.date):[];
 const link='/coach/lineups/'+query(current.id)+(next?'&date='+encodeURIComponent(next.date):'');
 const pending=data?.rows.filter(r=>r.scheduled&&!r.published&&!r.locked&&r.assigned)||[];
 pending.sort((a,b)=>a.publishAt.localeCompare(b.publishAt));
 const dateText=v=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(v));
 host.innerHTML='<div class="coach-dashboard-grid"><section class="coach-next-card"><h2>下一出战日</h2>'+(!data?'<p class="coach-empty">正在读取出战安排…</p>':next?'<div class="coach-next-date"><strong>'+esc(next.date.slice(5).replace('-','.'))+'</strong><span>'+esc(new Intl.DateTimeFormat('zh-CN',{weekday:'long'}).format(new Date(next.date+'T12:00:00+08:00')))+'</span><em>'+ (next.pending?'待安排':'已安排')+'</em></div><p class="coach-next-meta">'+esc(next.time)+' 首场　｜　'+esc(rows[0]?.stageName)+' · '+next.matches+' 半庄</p><div class="coach-next-bottom"><div class="coach-half-list">'+rows.map((r,i)=>'<div><span>第 '+(i+1)+' 半庄</span><time>'+esc(r.time)+'</time><small>'+esc(r.locked?'已锁定':r.published?'已公开':r.scheduled?'已预约':'未安排')+'</small></div>').join('')+'</div><a class="coach-action primary" href="'+link+'">'+(next.pending?'安排出战':'查看名单')+'</a></div>':'<div class="coach-empty">暂无后续出战赛程<small>赛程公布后将在这里提醒</small></div>')+'</section><section class="coach-release-card"><h2>发布安排</h2><div class="coach-release-content">'+calendar+'<strong>'+(pending.length?'已预约 '+pending.length+' 份名单':'暂无预约发布')+'</strong><p>'+(pending.length?'最近发布：'+esc(dateText(pending[0].publishAt)):'安排名单后可预约公开')+'</p><a class="coach-action" href="'+link+'">查看名单</a></div></section></div><section class="coach-recent-card"><div class="coach-form-heading"><h2>队员近况</h2><span>最近五场 · 左旧右新</span></div><div id="coach-recent-results" class="coach-empty">正在读取已发布战果…</div></section>';

 const ticket=++homeVersion,id=current.id,players=current.players.slice();
 publicData().then(value=>{
 if(ticket!==homeVersion)return;
 const event=value.tournaments.find(e=>e.id===id),box=document.querySelector('#coach-recent-results');
 const results=(event?.results||[]).slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.time||'').localeCompare(a.time||'')||Number(b.number||0)-Number(a.number||0));
 box.className='coach-player-form';
 box.innerHTML=players.length?players.map(player=>{
 const recent=results.flatMap(match=>(match.seats||[]).filter(seat=>seat.playerId===player.id&&Number.isInteger(seat.rank)&&seat.rank>=1&&seat.rank<=4).map(seat=>({match,rank:seat.rank}))).slice(0,5).reverse();
 return '<div class="coach-form-player"><span class="coach-form-name">'+esc(player.name)+'</span><div class="coach-form-ranks">'+(recent.length?recent.map(({match,rank})=>'<a class="coach-rank rank-'+rank+'" href="/#result?'+new URLSearchParams({event:id,id:match.id})+'" aria-label="'+esc(player.name+'，'+match.date+' '+(match.time||'')+'，第'+rank+'位，查看战果')+'" title="'+esc(match.date+' '+(match.time||'')+' · 第'+rank+'位')+'">'+rank+'</a>').join(''):'<span class="coach-form-none">暂无战果</span>')+'</div></div>';
 }).join(''):'<span class="coach-form-none">暂无本队选手</span>';
 }).catch(()=>{if(ticket===homeVersion)document.querySelector('#coach-recent-results').textContent='战果暂时无法读取，请刷新重试'});

}

// Only the active team's summary belongs on the dashboard. Never mount
// hidden lineup forms or keep scheduled player names in a global snapshot.
let loadVersion=0;
window.addEventListener('coach-profile-ready',async ({detail})=>{
  const sequence=++loadVersion;
  current=detail;
  lineup=null;
  drawHome();
  try{
    const response=await fetch('/api/coach/lineups/'+encodeURIComponent(detail.id)+'/',{cache:'no-store'});
    if(!response.ok)throw Error();
    const value=await response.json();
    if(sequence!==loadVersion)return;
    if(value.id!==detail.id)throw Error();
    const {nextMatchDay,rows}=value;
    lineup={nextMatchDay,rows:rows.map(({date,time,stageName,locked,published,scheduled,playerId,publishAt})=>
      ({date,time,stageName,locked,published,scheduled,assigned:Boolean(playerId),publishAt}))};
    drawHome();
  }catch(_){
    if(sequence!==loadVersion)return;
    for(const node of byId('coach-dashboard').querySelectorAll('.coach-next-card,.coach-release-card')){
      node.textContent='无法读取出战安排，请刷新重试。';
    }
  }
});
})();
