(() => {
function matchPayload(f){
 return {stageId:f.get('stageId'),date:f.get('date'),time:f.get('time'),number:Number(f.get('number')),commentators:String(f.get('commentators')||'').split(/[,，]/).map(x=>x.trim()).filter(Boolean),seats:[0,1,2,3].map(i=>event.kind==='team'?{teamId:f.get('seat'+i),playerId:null}:{teamId:null,playerId:f.get('seat'+i)})};
}
function renderMatchForm(){const d=event.document;$('#content').innerHTML=`<h1>赛程战果</h1><div class="card"><h2>安排对局</h2><form id="match-form"><div class="grid"><label>阶段<select name="stageId">${options(d.stages.filter(s=>!s.locked))}</select></label><label>日期<input type="date" name="date" required></label><label>桌号<select name="number" id="table-number">${Array.from({length:26},(_,i)=>`<option value="${i+1}">${esc(tableName(i+1))}</option>`).join('')}</select></label><label>时间<input name="time" id="table-time" type="time" value="19:30" required></label></div><div class="four">${['东','南','西','北'].map((n,i)=>`<label>${n} ${event.kind==='team'?'队伍':'选手'}<select name="seat${i}"><option value="">请选择</option>${options(event.kind==='team'?d.teams.filter(t=>t.active):d.players.filter(p=>p.active&&!p.nonPlayingCoach))}</select></label>`).join('')}</div><label>解说员<input placeholder="选填，例如：张三，李四（多位用逗号分隔）" name="commentators" maxlength="1200"></label><button class="secondary">安排赛程</button> <button class="primary" type="button" id="create-and-score">新建对局并录分</button></form></div><label>查看<select id="match-state"><option value="all">全部赛程与战果</option><option value="draft">待赛 / 未完成</option><option value="published">已完赛战果</option><option value="cancelled">已取消</option></select></label><div class="workspace-schedule"><div id="workspace-fixtures"></div><section class="card workspace-detail" id="workspace-match" aria-label="本场详情"></section></div>`;
 setupScheduleToolbar();
 if(!can('match'))$('#match-form').closest('.card').remove();bindQualificationChoices();bindStageTables();
 form('match-form',f=>command('match',matchPayload(f)));
 click('#create-and-score',async()=>{const formEl=$('#match-form');if(!formEl.reportValidity())return;const f=new FormData(formEl);await command('match',matchPayload(f));opened=event.document.matches.at(-1).id;render()});}
function setupScheduleToolbar(){
 const state=$('#match-state'),label=state.closest('label');
 const toolbar=document.createElement('div');toolbar.className='schedule-toolbar';
 const days=[...new Set(event.document.matches.map(m=>m.date))].sort();
 toolbar.innerHTML=`<label class="schedule-search">搜索<input type="search" id="schedule-query" placeholder="搜索队伍、选手" value="${esc(scheduleFilter.query)}"></label><label>比赛日<select id="schedule-day"><option value="">全部比赛日</option>${days.map(d=>`<option value="${esc(d)}">${esc(d)}</option>`).join('')}</select></label>`;
 label.before(toolbar);toolbar.append(label);
 const reset=document.createElement('button');reset.type='button';reset.textContent='重置';toolbar.append(reset);
 const day=toolbar.querySelector('#schedule-day'),query=toolbar.querySelector('#schedule-query');
 day.value=days.includes(scheduleFilter.date)?scheduleFilter.date:'';state.value=scheduleFilter.state;
}
function schedule(){
 workspaceContext();if(opened&&!event.document.matches.some(m=>m.id===opened))opened=null;if(opened){matchDetail();return}
 renderMatchForm();
 const day=$('#schedule-day'),query=$('#schedule-query'),state=$('#match-state');
 if(!workspaceUI.scheduleVisited&&!scheduleFilter.date){const days=[...day.options].map(o=>o.value).filter(Boolean),today=scheduleToday();day.value=days.includes(today)?today:days.find(d=>d>today)||days.at(-1)||''}
 workspaceUI.scheduleVisited=true;
 const update=()=>{scheduleFilter={...scheduleFilter,date:day.value,query:query.value,state:state.value};workspaceFixtures();workspaceFilterChips()};
 day.onchange=state.onchange=async()=>{if(!await resourceCanLeave()){day.value=scheduleFilter.date;state.value=scheduleFilter.state;return}update()};query.oninput=async()=>{if(!await resourceCanLeave()){query.value=scheduleFilter.query;return}update()};
 $('.schedule-toolbar>button').onclick=async()=>{if(!await resourceCanLeave())return;day.value='';query.value='';state.value='all';delete scheduleFilter.task;update()};
 const date=$('#match-form [name=date]');if(date&&!date.value)date.value=day.value||scheduleToday();
 update();workspaceCompactFilters();
}
function workspaceVisibleMatches(){const f=scheduleFilter;return event.document.matches.filter(m=>(!f.task||workspaceTaskMatches(m,f.task,scheduleToday()))&&(!f.date||m.date===f.date)&&(f.state==='all'||m.state===f.state)&&m.seats.map(s=>team(s.teamId)+' '+player(s.playerId)).join(' ').toLocaleLowerCase().includes(f.query.trim().toLocaleLowerCase())).sort((a,b)=>b.date.localeCompare(a.date)||a.number-b.number||a.time.localeCompare(b.time)||a.id.localeCompare(b.id))}
function workspaceFixtures(){
 const rows=workspaceVisibleMatches();if(!rows.some(m=>m.id===workspaceUI.matchId)){workspaceUI.matchId=rows[0]?.id||null;workspaceUI.tab=scheduleFilter.task==='comment'?'resources':'detail'}
 const groups=new Map();rows.forEach(m=>{const key=m.date+'|'+m.number;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m)});
 $('#workspace-fixtures').innerHTML=[...groups.values()].map(matches=>`<section class="card fixture-group"><div class="workspace-section-head"><h2>${esc(tableName(matches[0].number))} <small>${esc(matches[0].date)}</small></h2><span>${matches.length} 场半庄</span></div>${matches.map(m=>`<button type="button" class="workspace-fixture secondary ${m.id===workspaceUI.matchId?'selected':''}" data-select-match="${esc(m.id)}" aria-pressed="${m.id===workspaceUI.matchId}"><span class="fixture-time"><strong>${esc(m.time)}</strong><small>${workspaceStatus(m)}</small></span><span class="fixture-names"><strong>${esc(m.seats.map(s=>event.kind==='team'?team(s.teamId):player(s.playerId)).join(' / '))}</strong><small>${esc(event.document.stages.find(s=>s.id===m.stageId)?.name)} · ${m.seats.every(s=>s.playerId)?'名单已安排':'名单待安排'} · ${resourceData(m).commentators?.length?'解说 '+esc(resourceData(m).commentators.join('、')):'解说待安排'}</small></span><span>${m.id===workspaceUI.matchId?'已选中':'›'}</span></button>`).join('')}</section>`).join('')||'<div class="card">没有符合条件的对局</div>';
 document.querySelectorAll('[data-select-match]').forEach(b=>b.onclick=async()=>{if(b.dataset.selectMatch===workspaceUI.matchId)return;if(!await resourceCanLeave())return;workspaceUI.matchId=b.dataset.selectMatch;workspaceFixtures()});workspaceMatch(rows);
}
function workspaceMatch(rows){
 const m=rows.find(m=>m.id===workspaceUI.matchId),host=$('#workspace-match');if(!m){host.hidden=true;return}host.hidden=false;
 host.innerHTML=`<div class="workspace-section-head"><h2>${esc(tableName(m.number))} · ${esc(m.time)}</h2><span class="tag">${workspaceStatus(m)}</span></div><div class="workspace-tabs">${[['detail','对局详情'],['resources','对局资料'],['poster','出战海报']].map(([key,name])=>`<button type="button" class="secondary ${workspaceUI.tab===key?'selected':''}" data-workspace-tab="${key}" aria-pressed="${workspaceUI.tab===key}">${name}</button>`).join('')}</div><div id="workspace-tab-body"></div>`;
 host.querySelectorAll('[data-workspace-tab]').forEach(b=>b.onclick=async()=>{if(!await resourceCanLeave())return;workspaceUI.tab=b.dataset.workspaceTab;workspaceMatch(rows)});
 const body=$('#workspace-tab-body');
 if(workspaceUI.tab==='resources'&&m.state!=='cancelled'){
  body.innerHTML='<div id="resource-editor"></div>';resourceMatchId=m.id;resourceUI.closed=false;resourceEditor(m,rows);
  const close=async()=>{if(!await resourceCanLeave())return;workspaceUI.tab='detail';workspaceMatch(rows)};$('#resource-close').onclick=close;if($('#resource-cancel'))$('#resource-cancel').onclick=close;
  return;
 }
 if(workspaceUI.tab==='poster'){
  body.innerHTML=`<p>${esc(m.date)} · ${esc(tableName(m.number))} · ${esc(m.time)}</p><div class="workspace-seat-mini">${m.seats.map((s,i)=>`<div><small>${'东南西北'[i]}</small><strong>${esc(player(s.playerId))}</strong><small>${event.kind==='team'?esc(team(s.teamId)):''}</small></div>`).join('')}</div><p>解说：${esc((resourceData(m).commentators||[]).join('、')||'暂未安排')}</p><a class="button" href="/manage/posters/?${esc(new URLSearchParams({event:event.id,date:m.date,match:m.id,type:'lineup'}))}">制作本场出战海报 →</a><p><a href="/manage/posters/?${esc(new URLSearchParams({event:event.id,date:m.date,type:'daily'}))}">导出当日战报</a></p>`;return;
 }
 const locked=event.document.stages.find(s=>s.id===m.stageId)?.locked;
 body.innerHTML=`<div class="workspace-seat-mini">${m.seats.map((s,i)=>`<div><small>${'东南西北'[i]}</small><strong>${esc(player(s.playerId))}</strong><small>${event.kind==='team'?esc(team(s.teamId)):''}</small>${s.score!==undefined?`<b>${Number(s.score).toLocaleString()}</b>`:''}</div>`).join('')}</div><dl class="workspace-facts"><dt>比赛日</dt><dd>${esc(m.date)}</dd><dt>计分规则</dt><dd>${esc(m.rule?.name||'')} v${m.rule?.version||''}</dd><dt>阶段</dt><dd>${esc(event.document.stages.find(s=>s.id===m.stageId)?.name)}</dd></dl><div class="workspace-savebar">${can('random-seats')&&m.state==='draft'&&!m.seats.some(s=>'score'in s)&&!locked&&m.seatDraw?.mode!=='fixed'&&new Date(m.date+'T'+m.time+':00+08:00')>new Date()?'<button type="button" class="secondary" id="workspace-random">随机座位</button>':'<span></span>'}<button type="button" class="primary" id="workspace-score">${locked||m.readOnly||m.state==='cancelled'?'查看战果':m.state==='published'?'查看 / 更正比分':'录入比分 →'}</button></div>`;
 click('#workspace-score',()=>{workspaceUI.scheduleScroll=window.scrollY;opened=m.id;render()});click('#workspace-random',()=>command('random-seats',{id:m.id}));
}
function matchdayLivePanel(){
 if(!can('matchday-live'))return;
 const days=[...new Set(event.document.matches.map(m=>m.date))].sort();if(!days.length)return;
 const today=scheduleToday(),selected=days.includes(today)?today:days.find(d=>d>today)||days.at(-1);
 const panel=document.createElement('section');panel.className='card table-live-settings';panel.innerHTML=`<h2>桌次直播</h2><form id="matchday-live-form"><div class="grid"><label>比赛日<select name="date">${days.map(d=>`<option value="${esc(d)}" ${d===selected?'selected':''}>${esc(d)}</option>`).join('')}</select></label><label>桌次<select name="table"></select></label><label>B站直播间<input name="url" type="url" placeholder="https://live.bilibili.com/1750978495"></label></div><small>留空保存可移除直播入口</small><div class="actions"><button type="submit">保存直播</button></div></form>`;
 $('#content').querySelector('h1').after(panel);
 const f=panel.querySelector('form'),fill=()=>f.elements.url.value=event.document.tableLive?.[f.elements.date.value]?.[f.elements.table.value]||'';
 const tables=()=>{const rows=[...new Set(event.document.matches.filter(m=>m.date===f.elements.date.value).map(m=>String(m.number)))].sort((a,b)=>Number(a)-Number(b));f.elements.table.innerHTML=rows.map(n=>`<option value="${esc(n)}">${esc(tableName(n))}</option>`).join('');fill()};tables();let acceptedDate=f.elements.date.value,acceptedTable=f.elements.table.value;
 const selectContext=(dateChanged)=>{const date=f.elements.date.value,table=f.elements.table.value,dirty=f.elements.url.value!==(event.document.tableLive?.[acceptedDate]?.[acceptedTable]||'');const apply=()=>{f.elements.date.value=date;if(dateChanged)tables();else{f.elements.table.value=table;fill()}acceptedDate=f.elements.date.value;acceptedTable=f.elements.table.value};if(dirty){f.elements.date.value=acceptedDate;f.elements.table.value=acceptedTable;inlineDiscard(f,apply)}else apply()};f.elements.date.onchange=()=>selectContext(true);f.elements.table.onchange=()=>selectContext(false);form('matchday-live-form',values=>command('matchday-live',Object.fromEntries(values)));
}

function workspaceFilterChips(){const host=$('#workspace-filter-chips');if(!host)return;const f=scheduleFilter;host.innerHTML=[f.task?['task',workspaceTaskLabels[f.task]||dashboardTaskLabels[f.task]]:null,f.date?['date',f.date]:null,f.state!=='all'?['state',f.state==='draft'?'待赛 / 未完成':f.state==='published'?'已完赛':'已取消']:null].filter(Boolean).map(([key,label])=>`<button type="button" class="filter-chip" data-clear-filter="${key}">${esc(label)} <span aria-hidden="true">×</span><span class="sr-only-resource">移除此筛选</span></button>`).join('');host.querySelectorAll('button').forEach(b=>b.onclick=async()=>{if(!await resourceCanLeave())return;const k=b.dataset.clearFilter;scheduleFilter[k]=k==='state'?'all':'';schedule()})}
function workspaceCompactFilters(){const toolbar=$('.schedule-toolbar');if(!toolbar||toolbar.dataset.compact)return;toolbar.dataset.compact='1';const query=$('#schedule-query'),search=query.closest('label'),reset=toolbar.querySelector(':scope>button'),filters=document.createElement('details');filters.className='workspace-filter-menu';filters.innerHTML='<summary>筛选</summary><div class="workspace-filter-popover"></div>';const body=filters.lastElementChild;[$('#schedule-day'),$('#match-state')].forEach(el=>body.append(el.closest('label')));toolbar.append(filters);if(reset){reset.className='secondary';toolbar.append(reset)}const refresh=document.createElement('button');refresh.type='button';refresh.className='secondary';refresh.textContent='刷新';refresh.onclick=async()=>{if(!await resourceCanLeave())return;try{await load(event.id);notice('赛程已刷新')}catch(e){notice(e.message,true)}};toolbar.append(refresh);search.firstChild.textContent='';query.setAttribute('aria-label','搜索队伍、选手');const chips=document.createElement('div');chips.id='workspace-filter-chips';toolbar.after(chips);workspaceFilterChips()}

function openScheduleTask(task){
 scheduleFilter={date:'',query:'',state:'draft',task};
 workspaceUI.scheduleVisited=true;
 workspaceUI.matchId=null;
 workspaceUI.tab='detail';
 workspaceGo('schedule');
}

Object.assign(window, { schedule, matchdayLivePanel, openScheduleTask });
})();
