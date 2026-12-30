// Decorative only: retain published ranks, including ties and unranked entries.
function decorateRankingRice(){
 if(!['home','players','teams'].includes(route))return;
 const grains=[[9,5,-44],[6,9,-28],[11,12,35],[5,16,-18],[10,19,44],[7,23,-38],[13,26,58],[17,29,70]];
 const side=`<path class="rice-stem" d="M10 3C2 14 7 27 25 33"/>${grains.map(([x,y,a])=>`<g transform="translate(${x} ${y}) rotate(${a})"><ellipse class="rice-grain" rx="1.55" ry="3.25"/><path class="rice-grain-light" d="M-.45 -2.1Q-1 .1-.25 1.8"/></g>`).join('')}`;
 const art=`<svg class="rank-rice-art" viewBox="0 0 48 36" aria-hidden="true" focusable="false"><g>${side}</g><g transform="translate(48 0) scale(-1 1)">${side}</g></svg>`;
 document.querySelectorAll('#content .rank').forEach(el=>{
  if(el.classList.contains('rice-rank'))return;
  const label=el.textContent.trim();el.classList.add('rice-rank');
  if(!['1','2','3'].includes(label))return;
  el.dataset.podium=label;el.innerHTML=art+`<span class="rank-rice-number">${label}</span>`;
 });
}

/* Spectator redesign. Read-only, uses the existing published tournament projection. */
function recentFinishes(id, selected='all') {
 return sortedResults().filter(m=>selected==='all'||m.stageId===selected).flatMap(m=>m.seats.filter(s=>s.playerId===id).map(s=>s.rank==null?'—':(s.tied?'=':'')+s.rank)).slice(0,4).join(' / ')||'—';
}
function phaseProgress(id, selected, completed) {
 const total=tournament.schedule.filter(m=>(selected==='all'||m.stageId===selected)&&m.state!=='cancelled'&&m.players.some(p=>p.teamId===id)).length;
 return `${completed} / ${total}`;
}
function matchdayLive(m){const live=m.live;return live?`<a class="matchday-live ${live.status==='live'?'is-live':''}" href="${esc(live.url)}" target="_blank" rel="noopener noreferrer" aria-label="打开直播间${live.status==='offline'?'，尚未开播':''}" title="${live.status==='live'?'正在直播':live.status==='offline'?'直播间 · 尚未开播':'直播间 · 状态未知'}"><i aria-hidden="true"></i>LIVE</a>`:''}
function resultDisplayName(name, bonded) {
  if (!name) return '选手未记录';
  if (!bonded) return name;
  return name.replace(/\s*[·・•\-－—]\s*羁绊卡\s*$/u, '').trim() || name;
}
function resultYakumanBadges(match, playerId) {
  if (!playerId) return '';
  return (match.yakuman || []).filter(win => win.playerId === playerId).map(win => {
    const types = (win.types || []).join('＋') || '役满';
    const multiplier = Number(win.multiplier) > 1 ? ` · ${esc(win.multiplier)}倍役满` : '';
    return `<span class="result-yakuman-badge" title="役满">${esc(types)}${multiplier}</span>`;
  }).join('');
}
function resultCard(m){
 const winds='东南西北',known=m.seats.length===4&&new Set(m.seats.map(s=>s.wind)).size===4&&m.seats.every(s=>winds.includes(s.wind||'?'));
 const seats=[...m.seats];if(known)seats.sort((a,b)=>winds.indexOf(a.wind)-winds.indexOf(b.wind));
 return `<article class="card match-card viewer-result" data-result-card="${esc(m.id)}"><header class="match-meta"><span>${esc(m.date)} · ${esc(stageName(m.stageId))} · ${esc(tableName(m.table||''))} <b>${esc(m.time||'')}</b></span><span class="badge">已完赛</span></header><div class="viewer-score-labels"><span>座次</span><span>选手 / 所属队伍</span><span>终局点数</span><span>积分 PT</span><span>名次</span></div>${seats.map(s=>`<div class="viewer-score-row ${s.rank===1?'is-winner':''} ${route==='player'&&s.playerId===params.get('id')?'is-focused':''}"><span class="seat-wind">${known?esc(s.wind):'—'}</span><div class="viewer-person" style="--team:${esc(team(s.teamId)?.color||'#80765f')}"><span class="result-name-line">${s.playerId?`<a href="${href('player',{id:s.playerId})}">${esc(resultDisplayName(player(s.playerId)?.name, s.bond))}</a>`:'选手未记录'}${s.bond?'<span class="result-bond">羁绊</span>':''}${resultYakumanBadges(m, s.playerId)}</span>${tournament.type==='team'?`<small>${esc(team(s.teamId)?.name||'队伍待核对')}</small>`:''}</div><span class="raw-score">${s.score==null?'未记录':s.score.toLocaleString()}</span><strong class="${cl(s.points)}">${fmt(s.points)}</strong><span class="viewer-place">${s.rank==null?'—':(s.tied?'=':'')+s.rank}</span></div>`).join('')}<footer class="result-card-footer"><div class="result-media">${(m.penalties||[]).length?'<span class="badge red">含积分调整</span>':''}${[['videos','视频'],['records','牌谱']].flatMap(([k,label])=>(m.resources?.[k]?.length?m.resources[k].map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${label}${x.title?' · '+esc(x.title):''}</a>`):[`<span class="viewer-media-pending">${label}未上传</span>`])).join('')}</div><a href="${resultLink(m.id)}">对局详情 →</a></footer></article>`;
}
function bindResultCards(){} // Both scores are visible; links retain their own navigation.
function scheduleLineupView(m,mode){
 const seats=scheduleSeats(m),personal=tournament.type!=='team'||mode==='player';
 const known=m.seatOrderKnown!==false&&seats.length===4&&new Set(seats.map(p=>p.wind)).size===4&&seats.every(p=>'东南西北'.includes(p.wind||'?'));
 if(personal&&known)seats.sort((a,b)=>'东南西北'.indexOf(a.wind)-'东南西北'.indexOf(b.wind));
 return `<div class="schedule-lineup" data-lineup-mode="${personal?'player':'team'}">${seats.map(p=>{const name=p.playerId?player(p.playerId)?.name||'未知':m.state==='completed'?'选手未记录':'待公布';return `<div class="schedule-slot ${route==='team'&&p.teamId===params.get('id')?'is-own-team':''}">${personal&&known?`<span class="seat-wind">${esc(p.wind)}</span>`:''}<div class="schedule-contender">${personal?(p.playerId?avatar(p.playerId):'<span class="avatar unpublished">?</span>'):teamMark(p.teamId)}<div><strong>${esc(personal?name:team(p.teamId)?.name||'队伍待核对')}</strong>${personal&&tournament.type==='team'?`<small>${esc(team(p.teamId)?.name||'')}</small>`:''}</div></div></div>`}).join('')}</div>`;
}
function scheduleLineup(m,home=false){
 if(tournament.type!=='team')return scheduleLineupView(m,'player');
 const mode=fixtureView(m);return `<div class="fixture-lineup-views">${['team','player'].map(view=>scheduleLineupView(m,view).replace('class="schedule-lineup"',`class="schedule-lineup" aria-hidden="${view!==mode}" ${view!==mode?'inert':''}`)).join('')}</div>`;
}
function revealViewerChange(target){
 if(!target?.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 target.animate([{opacity:.4,translate:'0 4px'},{opacity:1,translate:'0 0'}],
  {duration:170,easing:'cubic-bezier(.2,.75,.25,1)'});
}
function bindFixtureCards(){
 if(tournament.type!=='team')return;
 document.querySelectorAll('[data-fixture-id]').forEach(card=>{const m=tournament.schedule.find(x=>x.id===card.dataset.fixtureId);if(!m||card.dataset.bound)return;card.dataset.bound='true';card.tabIndex=0;
 const update=()=>{const mode=fixtureView(m);card.dataset.view=mode;card.setAttribute('aria-label',`${m.date} ${m.time} ${tableName(m.table)}，当前${mode==='team'?'队伍':'选手'}，按回车切换`);button.setAttribute('aria-label',mode==='team'?'切换至选手':'切换至队伍');button.title=button.getAttribute('aria-label')};
 const toggle=()=>{fixtureViews.set(tournament.id+':'+m.id,fixtureView(m)==='player'?'team':'player');card.querySelectorAll('.fixture-lineup-views>.schedule-lineup').forEach(view=>{const inactive=view.dataset.lineupMode!==fixtureView(m);view.setAttribute('aria-hidden',String(inactive));view.inert=inactive;if(!inactive)revealViewerChange(view)});update()};
 card.querySelectorAll('.fixture-view-toggle').forEach(b=>b.remove());const button=document.createElement('button');button.type='button';button.className='fixture-view-toggle';button.textContent='⇄';button.onclick=e=>{e.stopPropagation();toggle()};card.append(button);update();
 card.onclick=e=>{if(e.target.closest('a,button,input,select,textarea')||window.getSelection()?.toString())return;toggle()};card.onkeydown=e=>{if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggle()}};
 });
}
function fixtureCard(m){return `<article class="viewer-fixture" data-fixture-id="${esc(m.id)}"><div class="schedule-time"><strong>${esc(m.time||'时间待定')}</strong><small>${esc(stageName(m.stageId))} · ${esc(tableName(m.table))}</small><span class="badge">${m.state==='completed'?'已完赛':m.state==='cancelled'?'已取消':'待开始'}</span><span class="fixture-commentators">解说：${esc(m.resources?.commentators?.length?m.resources.commentators.join('、'):'待公布')}</span>${m.resultId?`<a class="fixture-result-inline" href="${href('result',{id:m.resultId})}">查看赛果 ›</a>`:''}</div>${scheduleLineup(m)}</article>`}
function groupFixtures(matches){const groups=new Map();matches.forEach(m=>{const key=String(m.stageId)+':'+String(m.table);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m)});return `<div class="viewer-tables">${[...groups.values()].map(ms=>`<section class="viewer-table" data-table="${esc(displayTable(ms[0].table))}"><header><h3>${esc(tableName(ms[0].table))}</h3>${matchdayLive(ms.find(m=>m.live)||ms[0])||'<span class="viewer-live-pending">直播待公布</span>'}</header>${ms.map(fixtureCard).join('')}</section>`).join('')}</div>`}
function homeNextMatchDay(){const day=nextMatchDay(tournament);return `<section class="viewer-matchday"><div class="section-head"><div><h2>${day.state==='finished'?'赛事已结束':day.state==='today'?'今日比赛日':'下一比赛日'}</h2>${day.date?`<p>${esc(day.date)} · ${day.matches.length} 场半庄</p>`:''}</div><a href="${href('schedule')}">完整赛程 →</a></div>${day.matches.length?groupFixtures(day.matches):empty(day.state==='finished'?'本赛事已完结。':'后续赛程尚未公布。')}</section>`}
function viewerRanking(){
 const kind=tournament.type==='team'?'team':'player',ctx=teamBoardContext(tournament),selected=ctx.stage;
 const rows=[...(kind==='team'?ctx.rows:getStats('player',selected,'competitive'))].sort((a,b)=>b.total-a.total),moves=rankMovements(tournament,kind,selected,rows),q=qualificationMap(tournament,kind,selected);
 return `<div class="viewer-rank-scroll"><table class="viewer-rank"><thead><tr><th>排名 / ${kind==='team'?'队伍':'选手'}</th><th>积分 PT</th><th>名次变化</th><th>最近${kind==='team'?'比赛日':'半庄'}变动</th><th>距前一名</th><th>${kind==='team'?'本阶段半庄':'场数'}</th></tr></thead><tbody>${rows.map((r,i)=>{const rank=rows.findIndex(x=>x.total===r.total)+1,boundary=q&&!q.special&&i&&q.rows[rows[i-1].id]?.rank<=q.count&&q.rows[r.id]?.rank>q.count;return `${boundary?'<tr class="qualification-divider"><td colspan="6">晋级线 · 前 '+q.count+' 名，同分并列</td></tr>':''}<tr><td><a class="identity" href="${href(kind,{id:r.id,stage:selected})}"><span class="rank">${rows.some(x=>x.games)?rank:'—'}</span>${kind==='team'?teamMark(r.id):avatar(r.id)}<strong>${esc(r.name)}</strong>${q?.special&&q.rows[r.id]?.qualified?'<small class="badge">已晋级</small>':''}</a></td><td class="${cl(r.total)}">${fmt(r.total)}</td><td>${rankChangeLabel(moves[r.id])}</td><td>${trendControl(kind,r.id,selected)}</td><td class="rank-gap">${i?((rows[i-1].total-r.total)/10).toFixed(1):'—'}</td><td>${kind==='team'?phaseProgress(r.id,selected,r.games):r.games}</td></tr>`}).join('')}</tbody></table></div>`;
}
function home(){if(tournament.historical){historyHome();return}const latest=sortedResults().slice(0,4),leader=getStats('player').filter(r=>r.games>0)[0];
 $('content').innerHTML=`${competitionFocus(tournament)}${homeNextMatchDay()}<div class="viewer-home-columns"><section><div class="section-head"><h2>最近赛果</h2><a href="${href('results')}">完整赛果 →</a></div><div class="match-grid">${latest.map(resultCard).join('')||empty('等待首场赛果')}</div></section><aside><section><div class="section-head"><h2>${teamBoardContext(tournament).finished?'最终排名':'实时排行'}</h2><a href="${href(tournament.type==='team'?'teams':'players')}">完整榜单 →</a></div>${viewerRanking()}</section><section class="viewer-spotlight"><div class="section-head"><h2>选手聚焦</h2><a href="${href('players')}">所有选手 →</a></div>${leader?`<a class="viewer-spotlight-person" href="${href('player',{id:leader.id})}"><div class="spotlight-identity">${avatar(leader.id)}<div><h3>${esc(leader.name)}</h3><p>${esc(team(player(leader.id)?.teamId)?.name||'')}</p></div></div><div class="viewer-spotlight-stats"><span class="spotlight-total"><strong class="${cl(leader.total)}">${fmt(leader.total)}</strong>累计 PT</span><span><strong>${leader.games}</strong>场数</span><span><strong>${fixed(leader.avgRank)}</strong>平均顺位</span><span class="spotlight-placements" title="依次为一、二、三、四位次数"><strong>${leader.places.map(n=>`<i>${Number.isInteger(n)?n:n.toFixed(2)}</i>`).join('-')}</strong>顺位数</span></div></a>`:empty('等待首场成绩')}</section></aside></div>`;
}
function alignSchedulePreview(){
 if(!['schedule','results'].includes(route))return;
 document.querySelectorAll(route==='results'?'.viewer-result-day':'.refined-schedule').forEach(group=>{const old=group.querySelector(':scope > .card:not(.day-ledger)');if(!old)return;const cards=[...old.querySelectorAll('[data-fixture-id]')],groups=new Map();cards.forEach(card=>{const m=tournament.schedule.find(x=>x.id===card.dataset.fixtureId),key=m.stageId+':'+m.table;if(!groups.has(key))groups.set(key,{m,cards:[]});groups.get(key).cards.push(card)});const wrap=document.createElement('div');wrap.className='viewer-tables';groups.forEach(({m,cards})=>{const section=document.createElement('section');section.className='viewer-table';section.dataset.table=displayTable(m.table);section.innerHTML=`<header><h3>${esc(tableName(m.table))}</h3><span class="viewer-table-note">${esc(stageName(m.stageId))}</span></header>`;cards.forEach((c,i)=>{const fixture=tournament.schedule.find(x=>x.id===c.dataset.fixtureId);const order=tournament.schedule.filter(x=>x.date===fixture.date&&x.table===fixture.table&&x.stageId===fixture.stageId).sort((a,b)=>a.time.localeCompare(b.time)).findIndex(x=>x.id===fixture.id)+1;const time=c.querySelector('.schedule-time');if(time)time.insertAdjacentHTML('beforeend',`<small>第 ${order} 场</small>`);const badge=c.querySelector('.schedule-main h3 .badge');if(badge&&time)time.append(badge);const result=c.querySelector('.schedule-result-link');if(result&&time){result.textContent='查看赛果 ›';time.append(result)}const actions=c.querySelector('.schedule-actions');if(actions&&!actions.textContent.trim())actions.remove();section.append(c)});wrap.append(section)});old.replaceWith(wrap)});
}
function refineViewerDesignBase(){
 if(route==='results'){
  const grid=document.querySelector('.results-grid');if(grid){const days=new Map();const resultById=new Map(tournament.results.map(m=>[m.id,m]));[...grid.children].sort((a,b)=>{const x=resultById.get(a.dataset.resultCard),y=resultById.get(b.dataset.resultCard);return (x?.date||'').localeCompare(y?.date||'')||(x?.time||'').localeCompare(y?.time||'')}).forEach(card=>{const m=tournament.results.find(m=>m.id===card.dataset.resultCard);if(!m)return;if(!days.has(m.date))days.set(m.date,new Map());const tables=days.get(m.date),key=m.stageId+':'+m.table;if(!tables.has(key))tables.set(key,{m,cards:[]});tables.get(key).cards.push(card)});grid.className='viewer-result-days';days.forEach((tables,date)=>{const section=document.createElement('section');section.className='viewer-result-day';section.innerHTML=`<h2>${esc(date)}</h2><div class="viewer-tables"></div>`;tables.forEach(({m,cards})=>{const table=document.createElement('section');table.className='viewer-results-table';table.dataset.table=displayTable(m.table);table.innerHTML=`<h3>${esc(tableName(m.table))} <small>${esc(stageName(m.stageId))}</small></h3>`;cards.forEach(c=>{
    const meta=c.querySelector('.match-meta > span:first-child');
    const time=meta?.querySelector('b');
    if(time){
     if(!time.textContent.trim())time.textContent='时间待定';
     meta.replaceChildren(time);
    }
    table.append(c);
   });section.lastElementChild.append(table)});grid.append(section)})}
 }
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
}
// Player statistics use one stage selector and compact placement counts.
const playerProfileBase=profile;
profile=function(){
 if(route==='player'&&!params.has('stage')){
  const current=tournament.stages.find(s=>s.id===tournament.currentStage)||tournament.stages.at(-1);
  if(current)params.set('stage',current.id);
 }
 return playerProfileBase();
};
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

const viewerResultDates=new Map();
const viewerScheduleDates=new Map();
let viewerDatesObserver;
function refineViewerDesign(){
 setupTeamFollows();
 viewerDatesObserver?.disconnect();
 decorateRankingRice();
 refineViewerDesignBase();
 refinePlayerStatistics();
 if(!['schedule','results'].includes(route))return;
 const groups=[...document.querySelectorAll(route==='results'?'.viewer-result-day':'.refined-schedule')];if(!groups.length)return;
 const nav=document.createElement('nav');nav.className='viewer-date-jump';nav.setAttribute('aria-label','跳到比赛日');
 const window=document.createElement('div');window.className='viewer-date-window';const dateButtons=new Set();
 const resultKey=params.get('event')||tournament.id;const requestedDate=tournament.results.find(m=>m.id===params.get('focus'))?.date||viewerResultDates.get(resultKey);
 const resultDays=groups.map(g=>tournament.results.find(m=>m.id===g.querySelector('[data-result-card]')?.dataset.resultCard)?.date).filter(Boolean);
 const fixtures=route==='schedule'?groups.flatMap(g=>Array.from(g.querySelectorAll('[data-fixture-id]'),card=>tournament.schedule.find(m=>m.id===card.dataset.fixtureId))).filter(Boolean):[];
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
 const scheduleKey=[resultKey,params.get('stage'),fixtures[0]?.date.slice(0,7)].join(':');
 const previous=viewerScheduleDates.get(scheduleKey)||params.get('day');
 const scheduleDate=fixtures.some(m=>m.date===previous)?previous:
   (fixtures.find(m=>m.date>=today&&m.state==='scheduled')||fixtures.find(m=>m.date>=today)||fixtures.at(-1))?.date;
 const activeDate=route==='schedule'?scheduleDate:resultDays.includes(requestedDate)?requestedDate:[...resultDays].sort().at(-1);
 // The day heading carries the visible count. Keep the live region for date changes.
 document.querySelector('#content .filter-feedback')?.classList.add('matchday-announcement');
 const showScheduleDay=date=>{
  groups.forEach(group=>group.hidden=group.dataset.scheduleDate!==date);
  const feedback=document.querySelector('#content .filter-feedback');
  if(feedback)feedback.textContent=date+' · 共 '+fixtures.filter(m=>m.date===date).length+' 场对局';
 };

 const showResultDay=date=>{viewerResultDates.set(resultKey,date);groups.forEach(g=>{g.hidden=g.dataset.resultDate!==date});const feedback=document.querySelector('#content .filter-feedback');if(feedback){const n=groups.filter(g=>!g.hidden).reduce((n,g)=>n+g.querySelectorAll('[data-result-card]').length,0);feedback.textContent=date+' · 共 '+n+' 场已发布对局'}};
 groups.forEach(group=>{const card=group.querySelector(route==='results'?'[data-result-card]':'[data-fixture-id]'),m=route==='results'?tournament.results.find(x=>x.id===card?.dataset.resultCard):tournament.schedule.find(x=>x.id===card?.dataset.fixtureId);if(!m)return;if(route==='results')group.dataset.resultDate=m.date;else group.dataset.scheduleDate=m.date;const b=document.createElement('button');b.type='button';const weekday=new Intl.DateTimeFormat('zh-CN',{weekday:'short'}).format(new Date(m.date+'T12:00:00'));const heading=group.querySelector(':scope > h2');if(heading){
   const count=group.querySelectorAll(route==='results'?'[data-result-card]':'[data-fixture-id]').length;
   heading.classList.add('matchday-summary');
   heading.innerHTML=`<span>${esc(m.date.replace(/^(\d{4})-(\d{2})-(\d{2})$/,(_,y,mo,d)=>y+'年'+Number(mo)+'月'+Number(d)+'日'))}</span><em>${esc(weekday)}</em><small>共 ${count} 场半庄</small>`;
  }
  if(dateButtons.has(m.date))return;dateButtons.add(m.date);b.innerHTML=`<strong>${esc(Number(m.date.slice(5,7))+'月'+Number(m.date.slice(8))+'日')}</strong><small>${esc(weekday)}</small>`;b.setAttribute('aria-pressed',String(m.date===activeDate));b.onclick=()=>{if(b.getAttribute('aria-pressed')==='true')return;window.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(route==='results')showResultDay(m.date);else {viewerScheduleDates.set(scheduleKey,m.date);showScheduleDay(m.date)}revealViewerChange(group)};window.append(b)});
 [-1,1].forEach(dir=>{const b=document.createElement('button');b.type='button';b.className='viewer-date-arrow';b.textContent=dir<0?'‹':'›';b.setAttribute('aria-label',dir<0?'查看更早比赛日':'查看更晚比赛日');b.onclick=()=>window.scrollBy({left:dir*window.clientWidth*.8,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});nav.append(b);if(dir<0)nav.append(window)});
 const filters=document.querySelector('#content .search-toolbar');if(filters)filters.before(nav);else groups[0].before(nav);
 if(route==='results')showResultDay(activeDate);else showScheduleDay(activeDate);
 const arrows=nav.querySelectorAll('.viewer-date-arrow');
 function centerActiveDay(){
  const selected=window.querySelector('[aria-pressed=true]');
  if(!selected||!window.clientWidth)return;
  const bounds=window.getBoundingClientRect(),button=selected.getBoundingClientRect();
  const left=window.scrollLeft+button.left-bounds.left+(button.width-bounds.width)/2;
  // Scroll only the date strip. The browser clamps the first and last days.
  window.scrollTo({left,behavior:'instant'});
 }
 function layoutDates(){
  const compact=matchMedia('(max-width:760px)').matches;
  const available=Math.min(nav.clientWidth,compact?760:718);
  const fits=dateButtons.size*(compact?90:110)-8<=available;
  nav.classList.toggle('dates-fit',fits);
  arrows.forEach(arrow=>{arrow.style.display=fits?'none':''});
  centerActiveDay();
 }
 window.addEventListener('click',e=>{
  if(e.target.closest('button[aria-pressed=true]'))centerActiveDay();
 });
 layoutDates();
 viewerDatesObserver=new ResizeObserver(layoutDates);
 viewerDatesObserver.observe(nav);
 viewerDatesObserver.observe(window);
 viewerDatesObserver.observe(window.querySelector('button')||nav);
}
fetch('./data.json').then(r=>{if(!r.ok)throw Error('无法获取公开赛事');return r.json()}).then(value=>{data=value;if(!data.tournaments.length){$('content').innerHTML=empty('暂无公开赛事。');return}render()}).catch(error=>{console.error('Public page render failed',error);$('content').innerHTML=empty('赛事数据暂时无法加载。请刷新页面重试。')});

// Preferences stay on this browser and never change public standings.
const localFollows = new Map();
function setupTeamFollows(){
 if(tournament.type!=='team'||tournament.historical||!tournament.teams.length||!['home','team','teams'].includes(route))return;
 const root=$('content'),key='hql.follow.v1.'+tournament.id;
 if(root.querySelector('.follow-panel'))return;
 let ids=localFollows.get(key)||[];
 try{const saved=JSON.parse(localStorage.getItem(key));if(Array.isArray(saved))ids=saved}catch{}
 const chosen=new Set(ids.filter(id=>team(id)));
 const panel=document.createElement('div');
 panel.className='follow-panel';
 if(route==='team'){
  const link=root.querySelector('.back-link');
  if(!link||!team(params.get('id')))return;
  link.after(panel);
 }else if(route==='teams'){
  const filters=root.querySelector('.search-toolbar');
  if(!filters)return;
  filters.append(panel);
 }else root.prepend(panel);
 const notice=document.createElement('small');
 notice.setAttribute('role','status');
 function save(id){
  if(chosen.has(id))chosen.delete(id);else chosen.add(id);
  localFollows.set(key,[...chosen]);
  try{localStorage.setItem(key,JSON.stringify([...chosen]));notice.textContent=''}
  catch{notice.textContent='浏览器限制存储，仅本次页面有效'}
 }
 function list(){
  const ctx=teamBoardContext(tournament),results=sortedResults();
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
  const pending=tournament.archived?[]:tournament.schedule.filter(m=>m.state==='scheduled'&&m.date>=today)
   .sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
  return [...chosen].map(id=>{
   const row=ctx.rows.find(r=>r.id===id),rank=row&&1+ctx.rows.filter(r=>r.total>row.total).length;
   const next=pending.find(m=>m.players.some(p=>p.teamId===id));
   const last=results.find(m=>m.seats.some(s=>s.teamId===id));
   const link=next?href('schedule',{team:id,from:next.date,to:next.date}):last?href('result',{id:last.id}):'';
   const match=next||last;
   return `<article class="follow-card"><a href="${href('team',{id})}">${teamMark(id)}<strong>${esc(team(id).name)}</strong></a>
   <div>${esc(stageName(ctx.stage))} · ${row?.games?`第 ${rank} 名　<b class="${cl(row.total)}">${fmt(row.total)} PT</b>`:row?'暂未出战':'本阶段未参赛'}</div>
   ${match?`<a class="follow-match" href="${link}">${next?'下一场':'最近赛果'} · ${esc(match.date.slice(5))} ${esc(match.time)} · ${esc(tableName(match.table||''))} →</a>`:'<small>暂无赛程</small>'}</article>`;
  }).join('');
 }
 const action=document.createElement('button');
 action.type='button';action.className='follow-action';
 function draw(){
  if(route==='team'){
   const id=params.get('id'),on=chosen.has(id);
   action.textContent=on?'★ 已关注':'☆ 关注队伍';
   action.setAttribute('aria-pressed',String(on));
   action.onclick=()=>{save(id);draw()};
   panel.append(action,notice);return;
  }
  const show=route==='home'&&chosen.size;
  panel.innerHTML=show?`<div class="section-head"><h2>我的关注</h2></div><div class="follow-grid">${list()}</div>`:'';
  action.textContent=chosen.size?'★ 管理关注（'+chosen.size+'）':'☆ 关注队伍';
  if(route==='teams'){action.title=chosen.size?'管理关注':'关注队伍';action.setAttribute('aria-label',action.title);action.textContent=chosen.size?'★':'☆'}
  action.onclick=manage;
  (panel.querySelector('.section-head')||panel).append(action,notice);
 }
 function manage(){
  const dialog=document.createElement('dialog');
  dialog.className='follow-picker';dialog.setAttribute('aria-label','关注队伍');
  dialog.innerHTML='<header><strong>关注队伍</strong><button type="button">完成</button></header><small>仅保存在当前浏览器，按赛事分别记录</small><div></div>';
  const options=dialog.querySelector('div');
  for(const t of tournament.teams){
   const btn=document.createElement('button');btn.type='button';
   btn.innerHTML=teamMark(t.id)+'<span>'+esc(t.name)+'</span><b aria-hidden="true"></b>';
   const update=()=>{btn.setAttribute('aria-pressed',String(chosen.has(t.id)));btn.lastChild.textContent=chosen.has(t.id)?'★':'☆'};
   btn.onclick=()=>{save(t.id);update();btn.classList.toggle('just-followed',chosen.has(t.id))};update();options.append(btn);
  }
  dialog.querySelector('header button').onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();if(panel.isConnected){draw();action.focus({preventScroll:true})}};
  panel.append(dialog);dialog.showModal();
 }
 draw();
}
