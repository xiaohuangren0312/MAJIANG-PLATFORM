// Shared match cards, seats and table labels for home, calendars and profiles.
function scheduleSeats(m){return m.players.map(p=>({...p,playerId:(p.lineupPublished===true||m.lineupPublished===true||!!m.resultId)?p.playerId:null}))}
const fixtureViews=new Map();
function fixtureView(m,home=false){return fixtureViews.get(tournament.id+':'+m.id)||'team'}
function tableName(value){const n=/^\d+$/.test(String(value))?Number(value):null;return tournament?.tables?.find(t=>t.number===n)?.name||(displayTable(value)+'桌')}
function displayTable(value){if(!/^\d+$/.test(String(value)))return value;let n=Number(value),out='';while(n>0){out=String.fromCharCode(65+(n-1)%26)+out;n=Math.floor((n-1)/26)}return out}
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
function alignSchedulePreview(){
 if(!['schedule','results'].includes(route))return;
 document.querySelectorAll(route==='results'?'.viewer-result-day':'.refined-schedule').forEach(group=>{const old=group.querySelector(':scope > .card:not(.day-ledger)');if(!old)return;const cards=[...old.querySelectorAll('[data-fixture-id]')],groups=new Map();cards.forEach(card=>{const m=tournament.schedule.find(x=>x.id===card.dataset.fixtureId),key=m.stageId+':'+m.table;if(!groups.has(key))groups.set(key,{m,cards:[]});groups.get(key).cards.push(card)});const wrap=document.createElement('div');wrap.className='viewer-tables';groups.forEach(({m,cards})=>{const section=document.createElement('section');section.className='viewer-table';section.dataset.table=displayTable(m.table);section.innerHTML=`<header><h3>${esc(tableName(m.table))}</h3><span class="viewer-table-note">${esc(stageName(m.stageId))}</span></header>`;cards.forEach((c,i)=>{const fixture=tournament.schedule.find(x=>x.id===c.dataset.fixtureId);const order=tournament.schedule.filter(x=>x.date===fixture.date&&x.table===fixture.table&&x.stageId===fixture.stageId).sort((a,b)=>a.time.localeCompare(b.time)).findIndex(x=>x.id===fixture.id)+1;const time=c.querySelector('.schedule-time');if(time)time.insertAdjacentHTML('beforeend',`<small>第 ${order} 场</small>`);const badge=c.querySelector('.schedule-main h3 .badge');if(badge&&time)time.append(badge);const result=c.querySelector('.schedule-result-link');if(result&&time){result.textContent='查看赛果 ›';time.append(result)}const actions=c.querySelector('.schedule-actions');if(actions&&!actions.textContent.trim())actions.remove();section.append(c)});wrap.append(section)});old.replaceWith(wrap)});
}
