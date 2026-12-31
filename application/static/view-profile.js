function trend(history){if(!history.length)return empty('尚无已发布对局');let sum=0;const values=[0,...history.map(v=>sum+=v)],min=Math.min(...values),max=Math.max(...values),range=max-min||1;return `<svg viewBox="0 0 900 160" preserveAspectRatio="none" role="img" aria-label="按时间累计的原始净积分走势"><line x1="0" x2="900" y1="${140-(0-min)/range*120}" y2="${140-(0-min)/range*120}" stroke="#dde4d6"/><polyline fill="none" stroke="currentColor" stroke-width="3" points="${values.map((v,i)=>i/(values.length-1)*900+','+(140-(v-min)/range*120)).join(' ')}"/></svg>`}
function coachBadge(pid){return tournament.teams.some(t=>t.coach?.playerId===pid)?'<span class="badge">教练</span>':''}
function profile(){const isTeam=route==='team',id=params.get('id'),entity=isTeam?team(id):player(id),whichStage=stage(params);if(!entity){$('content').innerHTML=empty('找不到此公开资料。');return}const r=getStats(isTeam?'team':'player',whichStage,'raw').find(r=>r.id===id);if(!r){$('content').innerHTML=empty('此阶段尚无可展示的资料。');return}const ms=sortedResults().filter(m=>(whichStage==='all'||m.stageId===whichStage)&&m.seats.some(s=>(isTeam?s.teamId:s.playerId)===id));
 $('content').innerHTML=`<a class="back-link" href="${href(isTeam?'teams':'players')}">← 返回${isTeam?'队伍榜':'个人榜'}</a><div class="detail-hero ${isTeam?'team-profile-art':''}">${isTeam?teamMark(id):avatar(id)}<div><div class="eyebrow">${isTeam?'TEAM PROFILE':'PLAYER PROFILE'}</div><h1>${esc(entity.name)}</h1><p>${isTeam?esc(entity.bio||tournament.name):esc(entity.bio)}${isTeam&&entity.coach?'<br>'+coachLabel(entity):''}${!isTeam?coachBadge(id):''}${!isTeam&&entity.teamId?' · 当前 '+esc(team(entity.teamId)?.name):''}</p></div></div>`+stages()+`<div class="metric-grid">${[['原始累计积分',fmt(r.raw)],['已出场',r.games+' 场'],['平均顺位',fixed(r.avgRank)],['役满',r.yakuman===null?'未采集':r.yakuman+' 次'],['头名率',pct(r.topRate)],['连对率',pct(r.topTwo)],['避四率',pct(r.avoidLast)],['最高终局点数',r.best===null?'—':r.best.toLocaleString()]].map(([name,value])=>`<div><span>${name}</span><strong>${value}</strong></div>`).join('')}</div>`;
 if(isTeam){const members={};tournament.players.filter(p=>(p.bondStages?.[whichStage]||p.teamId)===id).forEach(p=>members[p.id]={name:p.name,id:p.id,games:0,points:0});ms.forEach(m=>m.seats.filter(s=>s.teamId===id&&s.playerId).forEach(s=>{const mem=members[s.playerId]??={name:player(s.playerId)?.name,id:s.playerId,games:0,points:0};mem.games++;mem.points+=s.teamPoints}));$('content').insertAdjacentHTML('beforeend',`<div class="section-head"><h2>队伍成员与贡献</h2><p>按当场代表队伍统计</p></div><div class="card">${Object.values(members).sort((a,b)=>b.points-a.points).map(mem=>`<a class="rank-row" href="${href('player',{id:mem.id,stage:whichStage})}"><span class="identity">${avatar(mem.id)}<span><strong>${esc(mem.name)} ${coachBadge(mem.id)}${player(mem.id)?.bondStages?.[whichStage]===id?'<span class="badge">羁绊</span>':''}</strong><small style="display:block;font-size:10px">${mem.games} 场 · ${player(mem.id)?.bondStages?.[whichStage]===id?'本阶段羁绊':player(mem.id)?.teamId===id?'当前成员':'历史成员'}</small></span></span><strong class="num ${cl(mem.points)}">${fmt(mem.points)}</strong></a>`).join('')}</div>`)}
 $('content').insertAdjacentHTML('beforeend',`<div class="section-head"><h2>${isTeam?'队伍积分对比':'赛季走势'}</h2><p>${isTeam?'查看全部队伍的阶段竞技积分':'原始净分累计，不包含压缩带入'}</p></div><div class="card timeline">${isTeam?`<button class="button" id="profile-team-trend">▥ 全部队伍积分走势</button>`:trend(r.history)}</div><div class="section-head"><h2>最近对局</h2><a href="${href('results',{search:entity.name,stage:whichStage})}">全部相关赛果 →</a></div><div class="match-grid">${ms.slice(0,3).map(resultCard).join('')||empty('尚未发布对局')}</div>`);if($('profile-team-trend'))$('profile-team-trend').onclick=()=>openTeamTrend(whichStage==='all'?teamBoardContext(tournament).stage:whichStage,'competitive');bindStages();
}
export function renderPage(){
 if(route==='player'&&!params.has('stage')){
  const current=tournament.stages.find(s=>s.id===tournament.currentStage)||tournament.stages.at(-1);
  if(current)params.set('stage',current.id);
 }
 return profile();
}

export function prepare(){
 refineProfile();
}

export function enhance(){
 if(route==='player'){
  const core=document.querySelector('.profile-core');
  const stats=getStats('player',stage(params)).find(row=>row.id===params.get('id'));
  if(core)core.insertAdjacentHTML('beforeend',`<div class="profile-recent" title="依次为一、二、三、四位次数"><span>顺位数</span><strong>${(stats?.places||[0,0,0,0]).map(n=>Number.isInteger(n)?n:n.toFixed(2)).join('-')}</strong></div>`);
 }
 if(route==='team'){
  const id=params.get('id'),ctx=teamBoardContext(tournament,params.get('stage')||'live'),r=ctx.rows.find(r=>r.id===id),core=document.querySelector('.profile-core');if(r&&core?.children[2])core.children[2].innerHTML=`<span>本阶段半庄 · 已完成 / 总数</span><strong>${phaseProgress(id,ctx.stage,r.games)}</strong>`;
  {
   const summary=document.querySelector('.ink-record-summary'),stats=getStats('team',stage(params),'raw').find(x=>x.id===id);
   if(summary&&stats?.places){const heading=summary.parentElement.querySelector('h2');if(heading)heading.textContent='战绩概况';const stageNav=document.querySelector('.ink-profile-controls .stage-nav');if(stageNav){const nav=stageNav.cloneNode(true);nav.classList.add('team-record-stages');summary.before(nav);nav.querySelectorAll('[data-stage]').forEach(button=>button.onclick=()=>{const q=Object.fromEntries(params);q.stage=button.dataset.stage;delete q.preview;navigate(route,q);requestAnimationFrame(()=>document.querySelector('.team-record-stages')?.scrollIntoView({block:'center'}))})}const line=document.createElement('div');line.className='team-place-counts';line.innerHTML=stats.places.map((n,i)=>`<span><small>${i+1}位</small><b>${Number.isInteger(n)?n:n.toFixed(2)}</b><small>次</small></span>`).join('');summary.querySelector('strong')?.after(line)}
  }
  const upcoming=document.querySelector('.ink-upcoming'),today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});if(upcoming){const matches=tournament.schedule.filter(m=>m.state==='scheduled'&&m.date>=today&&(stage(params)==='all'||m.stageId===stage(params))&&m.players.some(p=>p.teamId===id)).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));upcoming.className='viewer-upcoming';upcoming.innerHTML=matches.length?`<p class="note">${esc(matches[0].date)}</p>${matches.filter(m=>m.date===matches[0].date).map(fixtureCard).join('')}`:empty('暂无已公布的后续赛程')}
 }
 refinePlayerStatistics();
}
function refineProfile(){
 if(!['team','player'].includes(route))return;
 const content=$('content'),hero=content.querySelector('.detail-hero'),metrics=content.querySelector('.metric-grid');if(!hero||!metrics)return;
 content.classList.add('has-profile');
 const core=document.createElement('div');core.className='profile-core';[...metrics.children].slice(0,3).forEach(el=>core.append(el.cloneNode(true)));hero.after(core);
 if(route==='team'){
  const ctx=teamBoardContext(tournament,params.get('stage')||'live'),rows=getStats('team',ctx.stage,'competitive'),record=rows.find(r=>r.id===params.get('id'));
  if(record){const rank=rows.some(r=>r.games>0)?rows.filter(r=>r.total>record.total).length+1:'—';core.innerHTML=[['阶段排名',rank],['阶段竞技分',fmt(record.total)],['已出场',record.games+' 场']].map(([label,value])=>`<div><span>${label}</span><strong>${value}</strong></div>`).join('')}
 }

 const bio=hero.querySelector('p');if(bio&&bio.textContent.length>90){bio.classList.add('profile-bio');const button=document.createElement('button');button.type='button';button.className='bio-toggle';button.textContent='展开简介';button.setAttribute('aria-expanded','false');button.onclick=()=>{const open=bio.classList.toggle('expanded');button.textContent=open?'收起简介':'展开简介';button.setAttribute('aria-expanded',String(open))};bio.after(button)}
 const tabs=document.createElement('div');tabs.className='profile-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','资料内容');
 const records=document.createElement('section'),stats=document.createElement('section'),members=document.createElement('section');
 records.id='profile-records';stats.id='profile-stats';members.id='profile-members';
 const all=[...content.children];let section='';
 all.forEach(el=>{if(el===metrics){stats.append(el);return}if(el.classList.contains('section-head')){section=el.querySelector('h2')?.textContent==='队伍成员与贡献'?'members':el.querySelector('h2')?.textContent==='最近对局'?'records':'stats'}if(section)(section==='members'?members:section==='records'?records:stats).append(el)});
 const fixtures=document.createElement('section');fixtures.id='profile-fixtures';
 if(route==='team'){
  const matches=tournament.schedule.filter(m=>(stage(params)==='all'||m.stageId===stage(params))&&m.players.some(p=>p.teamId===params.get('id'))).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
  fixtures.innerHTML=matches.map(m=>`<div class="card profile-fixture" data-fixture-id="${esc(m.id)}"><div class="schedule-time">${esc(m.date)} · ${esc(m.time)}</div><p class="note">${esc(stageName(m.stageId))} · ${esc(tableName(m.table))} · ${m.state==='completed'?'已完赛':m.state==='cancelled'?'已取消':'待开始'}</p>${scheduleLineup(m)}</div>`).join('')||empty('尚未公布相关赛程');
 }
 const panels=route==='team'?[['members','队员',members],['fixtures','赛程',fixtures],['records','战绩',records],['stats','数据统计',stats]]:[['records','比赛记录',records],['stats','数据统计',stats]];
 panels.forEach(([key,label,panel],index)=>{panel.setAttribute('role','tabpanel');panel.hidden=index!==0;panel.setAttribute('aria-labelledby','tab-'+key);const b=document.createElement('button');b.id='tab-'+key;b.type='button';b.dataset.profileTab=key;b.textContent=label;b.setAttribute('role','tab');b.setAttribute('aria-controls',panel.id);b.setAttribute('aria-selected',String(index===0));b.onclick=()=>{panels.forEach(([k,,p])=>p.hidden=k!==key);tabs.querySelectorAll('button').forEach(x=>x.setAttribute('aria-selected',String(x===b)))};tabs.append(b)});
 content.append(tabs,...panels.map(x=>x[2]));
 const stageNav=content.querySelector(':scope > .stage-nav');if(stageNav){const controls=document.createElement('div');controls.className='ink-profile-controls';tabs.before(controls);controls.append(stageNav,tabs)}
 const identity=document.createElement('div');identity.className='ink-profile-identity';hero.before(identity);identity.append(hero,core);
 const kicker=hero.querySelector('.eyebrow');if(kicker)kicker.textContent=route==='team'?(window.HQL_BRAND?.name||'')+' · 队伍资料':(window.HQL_BRAND?.name||'')+' · 选手资料';
 if(route==='team'){
  tabs.querySelector('[data-profile-tab="members"]').textContent='队伍概览';
  members.classList.add('ink-team-overview');members.querySelector('.section-head h2').textContent='队员';
  const overview=document.createElement('div');overview.className='ink-profile-overview';
  const id=params.get('id'),selected=stage(params),today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
  const upcoming=tournament.schedule.filter(m=>m.state==='scheduled'&&m.date>=today&&(selected==='all'||m.stageId===selected)&&m.players.some(p=>p.teamId===id)).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))[0];
  const recent=sortedResults().filter(m=>(selected==='all'||m.stageId===selected)&&m.seats.some(s=>s.teamId===id));
  overview.innerHTML=`<section><div class="section-head"><h2>接下来的比赛</h2><button type="button" data-profile-jump="fixtures">全部赛程 →</button></div><div class="ink-upcoming">${upcoming?`<div class="ink-match-date"><strong>${esc(upcoming.date.slice(5).replace('-','.'))}</strong><small>${esc(upcoming.date.slice(0,4))}</small></div><div><strong>${esc(upcoming.time)}</strong><small>${esc(stageName(upcoming.stageId))} · ${esc(tableName(upcoming.table))}</small><p>${upcoming.players.map(p=>esc(team(p.teamId)?.name||'队伍待核对')).join(' · ')}</p></div><span class="badge">待开始</span>`:'<p class="note">暂无已公布的后续赛程</p>'}</div></section><section><div class="section-head"><h2>战绩概况</h2><button type="button" data-profile-jump="records">比赛记录 →</button></div><div class="ink-record-summary">${recent.length?`<strong>${recent.length} 场已发布对局</strong><p>最近比赛：${esc(recent[0].date)}</p>`:'<strong>等待首场成绩</strong><p>已发布的比赛成绩将在这里展示</p>'}</div></section>`;
  overview.querySelectorAll('[data-profile-jump]').forEach(b=>b.onclick=()=>tabs.querySelector(`[data-profile-tab="${b.dataset.profileJump}"]`).click());members.append(overview);
 }
}
function refinePlayerStatistics(){
 if(route!=='player')return;
 const selected=stage(params),record=getStats('player',selected,'raw').find(r=>r.id===params.get('id'));
 const nav=document.querySelector('.ink-profile-controls .stage-nav');
 if(nav){
  const label=document.createElement('label');label.className='player-stage-select';label.innerHTML=`<span>阶段</span><select aria-label="统计阶段">${[{id:'all',name:'全部阶段'},...tournament.stages].map(s=>`<option value="${esc(s.id)}" ${selected===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select>`;
  label.querySelector('select').onchange=e=>{const q=Object.fromEntries(params);q.stage=e.target.value;q.tab=document.querySelector('.profile-tabs [aria-selected=true]')?.dataset.profileTab||'records';navigate(route,q)};
  nav.replaceWith(label);
 }
 const timeline=document.querySelector('#profile-stats .timeline');
 if(timeline&&record){
  if(timeline.previousElementSibling?.classList.contains('section-head'))timeline.previousElementSibling.remove();
  const strip=document.createElement('section');strip.className='player-place-counts';strip.setAttribute('aria-label','顺位次数');
  strip.innerHTML=`<h2>顺位次数</h2><div>${(record.places||[0,0,0,0]).map((n,i)=>`<span><small>${i+1}位</small><strong>${Number.isInteger(n)?n:n.toFixed(2)}</strong><small>次</small></span>`).join('')}</div>`;
  timeline.replaceWith(strip);
 }
 if(params.get('tab')==='stats')document.querySelector('[data-profile-tab="stats"]')?.click();
}
