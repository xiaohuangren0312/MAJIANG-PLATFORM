(()=>{
const {esc}=window.HqlUI;
const {query,publicData}=window.CoachNavigation;
let mode='upcoming',version=0;
async function renderSchedule(data){const host=document.querySelector('#coach-schedule-content');if(!host)return;const ticket=++version;host.hidden=false;host.className='coach-schedule-list';host.textContent='正在加载本队赛程…';
try{const value=await publicData();if(ticket!==version)return;const event=value.tournaments.find(e=>e.id===data.id);const ids=new Set(data.teams.map(t=>t.id));const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const matches=(event?.schedule||[]).filter(m=>m.players.some(p=>ids.has(p.teamId)));const results=(event?.results||[]).filter(m=>m.seats.some(s=>ids.has(s.teamId)));
const selected=mode==='upcoming'?matches.filter(m=>m.state==='scheduled'&&m.date>=today):results;selected.sort((a,b)=>(a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''))*(mode==='upcoming'?1:-1));
const days=[...new Set(selected.map(m=>m.date))];host.innerHTML='<div class="coach-schedule-tabs"><button type="button" data-view="upcoming" aria-pressed="'+(mode==='upcoming')+'">接下来的比赛</button><button type="button" data-view="results" aria-pressed="'+(mode==='results')+'">已结束</button></div>'+(!event?'<p>赛事尚未公开，可在出战名单中查看本队安排。</p>':days.length?days.map(day=>'<details class="card"'+(day===days[0]?' open':'')+'><summary><strong class="day-caption"><span>'+esc(day.slice(0,4))+'</span><b>'+esc(day.slice(5).replace('-','.'))+'</b></strong><span>'+selected.filter(m=>m.date===day).length+' 半庄</span></summary>'+selected.filter(m=>m.date===day).map(m=>{const people=m.players||m.seats;const names=people.map(p=>{
 const name=esc(event.teams.find(t=>t.id===p.teamId)?.name||'队伍待定');
 return p.teamId===data.teams[0]?.id?'<b class="own-team">'+name+'</b>':name;
}).join('<span class="opponent-divider"> / </span>');return '<div class="match-row"><strong>'+esc(m.time||'')+'</strong><span>'+esc(({1:'一',2:'二',3:'三',4:'四'})[m.table]||m.table||'')+'桌</span><span>'+names+'</span><a href="'+(mode==='upcoming'?'/coach/lineups/'+query(data.id)+'&date='+encodeURIComponent(day):'/#result?'+new URLSearchParams({event:data.id,id:m.id}))+'">'+(mode==='upcoming'?'安排出战':'查看战果与资料')+'</a></div>'}).join('')+'</details>').join(''):'<div class="card">'+(mode==='upcoming'?'暂无后续出战赛程':'暂无已发布战果')+'</div>');host.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{mode=b.dataset.view;renderSchedule(data)});
}catch(_){host.innerHTML='<p>赛程加载失败，请稍后重试。</p><button type="button">重新加载</button>';host.querySelector('button').onclick=()=>renderSchedule(data)}}

window.addEventListener('coach-profile-ready',e=>renderSchedule(e.detail));
})();
