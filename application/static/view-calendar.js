export function renderPage(){
 if(route==='schedule') schedule();
 else results();
}
function results(){
 const filtered=sortedResults().filter(m=>matchesQuery(m,m.seats)&&(params.get('yakuman')!=='yes'||m.yakuman.length)&&(params.get('penalty')!=='yes'||m.penalties.length));
 const months=[...new Set(filtered.map(m=>m.date.slice(0,7)))].sort(),chosen=params.get('month'),month=chosen==='all'?'all':months.includes(chosen)?chosen:months.at(-1)||'',index=months.indexOf(month),rows=filtered.filter(m=>month==='all'||m.date.startsWith(month));
 $('content').innerHTML=title('赛果','')+`<div class="schedule-tools">${stages()}<div class="schedule-month"><button id="result-month-prev" aria-label="上一个有赛果的月份" ${index<=0?'disabled':''}>‹</button><select id="result-month" aria-label="赛果月份" ${!months.length?'disabled':''}>${months.map(x=>`<option value="${x}" ${x===month?'selected':''}>${x.slice(0,4)}年${Number(x.slice(5))}月</option>`).join('')}<option value="all" ${month==='all'?'selected':''}>全部月份</option></select><button id="result-month-next" aria-label="下一个有赛果的月份" ${index<0||index>=months.length-1?'disabled':''}>›</button></div></div>`+queryFilters(true)+`<div class="match-grid results-grid">${rows.map(resultCard).join('')}</div>`+(!rows.length?empty('没有符合条件的赛果，试试调整筛选。'):'');bindQuery(true);
 addFilterFeedback(rows.length,'场已发布对局');const move=month=>navigate('results',{...Object.fromEntries(params),month});$('result-month').onchange=e=>move(e.target.value);$('result-month-prev').onclick=()=>move(months[index-1]);$('result-month-next').onclick=()=>move(months[index+1]);
}
function schedule(){
 const rows=tournament.schedule.filter(m=>matchesQuery(m,scheduleSeats(m))&&(!params.get('state')||params.get('state')==='all'||m.state===params.get('state'))).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
 const months=[...new Set(rows.map(m=>m.date.slice(0,7)))],today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}),chosen=params.get('month'),month=months.includes(chosen)?chosen:(rows.find(m=>m.date>=today&&m.state==='scheduled')?.date||rows.at(-1)?.date||'').slice(0,7),index=months.indexOf(month),groups={};
 rows.filter(m=>m.date.startsWith(month)).forEach(m=>(groups[m.date]??=[]).push(m));
 const orderedGroups=Object.entries(groups);
 const dayPanel=(date,ms)=>{
  if(tournament.type!=='team')return '';
  const stages=[...new Set(ms.map(m=>m.stageId))];
  return stages.map(stage=>matchDaySummary(tournament,stage,date,stages.length>1)).join('');
 };
 $('content').innerHTML=`<div class="schedule-heading"><h1>赛程</h1></div><div class="schedule-tools">${stages()}<div class="schedule-month"><button id="month-prev" aria-label="上一个有赛程的月份" ${index<=0?'disabled':''}>‹</button><select id="schedule-month" aria-label="赛程月份">${months.map(x=>`<option value="${x}" ${x===month?'selected':''}>${x.slice(0,4)}年${Number(x.slice(5))}月</option>`).join('')}</select><button id="month-next" aria-label="下一个有赛程的月份" ${index>=months.length-1?'disabled':''}>›</button></div><button class="schedule-filter-toggle filter-icon-button" id="toggle-schedule-filters" aria-expanded="false" title="筛选" aria-label="筛选"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8z"/></svg></button></div><div id="schedule-filter-panel" hidden>${queryFilters(false)}</div>`+orderedGroups.map(([date,ms])=>`<section class="schedule-group refined-schedule"><h2>${esc(date.slice(5).replace('-','.'))} <small>周${'日一二三四五六'[new Date(date+'T12:00:00+08:00').getUTCDay()]} · ${ms.length} 场对局</small></h2>${dayPanel(date,ms)}<div class="card">${ms.map(m=>{
 const seats=scheduleSeats(m),known=m.seatOrderKnown!==false&&seats.length===4&&new Set(seats.map(p=>p.wind)).size===4&&seats.every(p=>'东南西北'.includes(p.wind||'?'));if(known)seats.sort((a,b)=>'东南西北'.indexOf(a.wind)-'东南西北'.indexOf(b.wind));
 return `<div class="schedule-row" data-fixture-id="${esc(m.id)}"><div class="schedule-time">${esc(m.time)}</div><div class="schedule-main"><h3>${esc(stageName(m.stageId))} · ${esc(tableName(m.table))}${m.pairingRound?` · 第 ${m.pairingRound} 轮`:''} <span class="badge">${m.state==='completed'?'已完赛':m.state==='cancelled'?'已取消':m.lineupPublished?'出战已公布':'待开始'}</span></h3>${scheduleLineup(m)}${m.resources?.commentators?.length?`<p class="note">解说：${esc(m.resources.commentators.join('、'))}</p>`:''}</div><div class="schedule-actions">${m.resultId?`<a class="schedule-result-link" href="${href('result',{id:m.resultId})}">查看赛果</a>`:m.state==='completed'?'<small>仅当日合计</small>':matchdayLive(m)}${[['videos','比赛回放'],['records','牌谱']].flatMap(([k,label])=>(m.resources?.[k]||[]).map(r=>`<a class="schedule-resource" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${label}${r.title?' · '+esc(r.title):''}</a>`)).join('')}</div></div>`}).join('')}</div></section>`).join('')+(!rows.length?empty('暂无符合条件的赛程。'):'');
 addFilterFeedback(rows.filter(m=>m.date.startsWith(month)).length,'场对局');bindQuery(false);const move=i=>navigate('schedule',{...Object.fromEntries(params),month:months[i]});$('month-prev').onclick=()=>move(index-1);$('month-next').onclick=()=>move(index+1);$('schedule-month').onchange=e=>navigate('schedule',{...Object.fromEntries(params),month:e.target.value});$('toggle-schedule-filters').onclick=()=>{const panel=$('schedule-filter-panel');panel.hidden=!panel.hidden;$('toggle-schedule-filters').setAttribute('aria-expanded',String(!panel.hidden))};if(['from','to','search','state'].some(k=>params.get(k))){$('schedule-filter-panel').hidden=false;$('toggle-schedule-filters').setAttribute('aria-expanded','true')}
}
function groupResults(){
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
}
const viewerResultDates=new Map();
const viewerScheduleDates=new Map();
let viewerDatesObserver;
export function dispose(){
 viewerDatesObserver?.disconnect();
 viewerDatesObserver=null;
}
export function enhance(){
 groupResults();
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
