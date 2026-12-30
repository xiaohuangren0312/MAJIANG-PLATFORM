/* Management workspaces. Revision-checked server commands remain authoritative. */
const workspaceUI={eventId:null,matchId:null,tab:'detail',teamId:null,dirty:false,busy:false};
function workspaceContext(){if(workspaceUI.eventId!==event.id){Object.assign(workspaceUI,{eventId:event.id,matchId:null,tab:'detail',teamId:null,dirty:false,busy:false,scheduleVisited:false})}}
async function workspaceCanLeave(){
 if(workspaceUI.busy){notice('正在保存，请稍候');return false}
 if(!workspaceUI.dirty)return true;
 const ok=await new Promise(resolve=>{const box=document.createElement('dialog');box.innerHTML='<h2>修改尚未保存</h2><p>离开后，未保存的修改将丢失。</p><div class="actions"><button type="button" class="secondary" data-stay>继续编辑</button><button type="button" class="danger" data-leave>放弃修改</button></div>';let accepted=false;document.body.append(box);box.onclose=()=>{box.remove();resolve(accepted)};box.querySelector('[data-stay]').onclick=()=>box.close();box.querySelector('[data-leave]').onclick=()=>{accepted=true;box.close()};box.showModal()});if(ok)workspaceUI.dirty=false;return ok;
}
document.addEventListener('click',async e=>{const el=e.target.closest('a,[data-page]');if(!el||!workspaceUI.dirty&&!workspaceUI.busy)return;if(el.tagName==='A'&&el.target==='_blank')return;e.preventDefault();e.stopImmediatePropagation();if(await workspaceCanLeave())el.click()},true);
window.addEventListener('beforeunload',e=>{if(workspaceUI.dirty||workspaceUI.busy){e.preventDefault();e.returnValue=''}});
function workspaceMore(buttons){return `<details class="workspace-more"><summary aria-label="更多操作">⋯</summary><div>${buttons}</div></details>`}
function workspaceStatus(m){
 if(m.state==='published')return '已发布';
 if(m.state==='cancelled')return '已取消';
 if(m.seats.every(s=>s.score!==undefined))return '待发布';
 return Date.parse(m.date+'T'+m.time+'+08:00')>Date.now()?'未开赛':'待录分';
}
function workspaceGo(target,match=null){page=target;opened=match;render()}
function schedule(){
 workspaceContext();if(opened&&!event.document.matches.some(m=>m.id===opened))opened=null;legacySchedule();if(opened)return;
 const old=$('.manage-matchdays');if(!old)return;
 old.outerHTML='<div class="workspace-schedule"><div id="workspace-fixtures"></div><section class="card workspace-detail" id="workspace-match" aria-label="本场详情"></section></div>';
 const day=$('#schedule-day'),query=$('#schedule-query'),state=$('#match-state');
 if(!workspaceUI.scheduleVisited&&!scheduleFilter.date){const days=[...day.options].map(o=>o.value).filter(Boolean),today=scheduleToday();day.value=days.includes(today)?today:days.find(d=>d>today)||days.at(-1)||''}
 workspaceUI.scheduleVisited=true;
 const update=()=>{scheduleFilter={...scheduleFilter,date:day.value,query:query.value,state:state.value};workspaceFixtures();workspaceFilterChips()};
 day.onchange=state.onchange=async()=>{if(!await resourceCanLeave()){day.value=scheduleFilter.date;state.value=scheduleFilter.state;return}update()};query.oninput=async()=>{if(!await resourceCanLeave()){query.value=scheduleFilter.query;return}update()};
 $('.schedule-toolbar>button').onclick=async()=>{if(!await resourceCanLeave())return;day.value='';query.value='';state.value='all';delete scheduleFilter.task;update()};$('#schedule-empty')?.remove();
 const date=$('#match-form [name=date]');if(date&&!date.value)date.value=day.value||scheduleToday();
 update();workspaceCompactFilters();
}
function workspaceVisibleMatches(){const f=scheduleFilter;return event.document.matches.filter(m=>(!f.task||workspaceTaskMatches(m,f.task,scheduleToday()))&&(!f.date||m.date===f.date)&&(f.state==='all'||m.state===f.state)&&m.seats.map(s=>team(s.teamId)+' '+player(s.playerId)).join(' ').toLocaleLowerCase().includes(f.query.trim().toLocaleLowerCase())).sort((a,b)=>b.date.localeCompare(a.date)||a.number-b.number||a.time.localeCompare(b.time)||a.id.localeCompare(b.id))}
function workspaceFixtures(){
 const rows=workspaceVisibleMatches();if(!rows.some(m=>m.id===workspaceUI.matchId)){workspaceUI.matchId=rows[0]?.id||null;workspaceUI.tab='detail'}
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
function overview(){
 workspaceContext();legacyOverview();const d=event.document,stage=d.stages.find(s=>!s.locked)||d.stages.at(-1),matches=d.matches.filter(m=>m.state!=='cancelled'),days=[...new Set(matches.map(m=>m.date))].sort(),today=scheduleToday(),day=days.find(x=>x>=today)||days.at(-1),current=matches.filter(m=>m.stageId===stage?.id),pending=matches.filter(m=>m.state==='draft'),noComment=matches.filter(m=>m.state==='draft'&&m.date>=today&&!resourceData(m).commentators?.length),stageCard=$('[data-stage-edit]')?.closest('.card');
 const published=current.filter(m=>m.state==='published').length;
 $('#content>.grid')?.remove();const section=document.createElement('div');section.className='overview-dashboard';section.innerHTML=`<div class="workspace-metrics"><article class="card"><small>当前阶段</small><strong>${esc(stage?.name||'尚未设置')}</strong><span class="tag">${event.archived?'已归档':event.completed?'已结束':stage?.locked?'已结算':'进行中'}</span></article><article class="card"><small>最近比赛日</small><strong>${esc(day||'尚未安排')}</strong><span>${day?matches.filter(m=>m.date===day).length:0} 场对局</span></article><article class="card"><small>本阶段进度</small><strong>${published} <em>/ ${current.length} 场已发布</em></strong><progress class="stage-progress" value="${published}" max="${current.length||1}" aria-label="本阶段已发布场次"></progress><span>${event.kind==='team'?d.teams.length+' 支队伍 · ':''}${d.players.length} 名选手</span></article></div><div class="workspace-dashboard-grid"><section class="card"><h2>待处理事项</h2>${workspaceTodoMarkup(matches,today)}</section><section class="card"><h2>赛事设置</h2><dl class="workspace-facts"><dt>公开状态</dt><dd>${event.public?'已公开':'赛事草稿'}</dd><dt>赛事类型</dt><dd>${event.kind==='team'?'团体赛':'个人赛'}</dd><dt>名单规模</dt><dd>${d.players.length} 人</dd></dl><button type="button" class="secondary" id="workspace-stages">编辑阶段</button></section></div>`;$('.overview-heading').after(section);
 if(stageCard){const details=document.createElement('details');details.className='workspace-stage-settings';stageCard.before(details);details.innerHTML='<summary>阶段设置</summary>';details.append(stageCard)}
 click('#workspace-stages',()=>{const el=$('.workspace-stage-settings');if(el){el.open=true;el.scrollIntoView({block:'nearest'})}});
 bindWorkspaceTodos(matches,today);
}
function roster(){
 workspaceContext();legacyRoster();if(event.kind!=='team')return;
 const d=event.document;if(!d.teams.some(t=>t.id===workspaceUI.teamId)&&!['all',''].includes(workspaceUI.teamId))workspaceUI.teamId=d.teams[0]?.id||'all';
 const teamForm=$('#team-form'),originalList=teamForm?.nextElementSibling||$('#content>.grid .roster-team')?.parentElement;originalList?.remove();
 const panel=$('#roster-search').closest('.card');panel.classList.add('workspace-roster-panel');
 const wrap=document.createElement('div');wrap.className='workspace-roster';panel.before(wrap);wrap.innerHTML='<section class="card workspace-team-list" aria-label="队伍目录"></section>';wrap.append(panel);
 const search=$('#roster-search');search.placeholder='搜索队伍、选手或编号';
 const choose=id=>{workspaceUI.teamId=id;$('#roster-team').value=id;rosterRows();draw()};
 const draw=()=>{const selected=d.teams.find(t=>t.id===workspaceUI.teamId),list=wrap.querySelector('.workspace-team-list');list.innerHTML=`<h2>参赛队伍</h2>${[{id:'all',name:'全部选手'},...d.teams,{id:'',name:'未分配选手'}].map(t=>`<button type="button" class="workspace-team secondary ${t.id===workspaceUI.teamId?'selected':''}" data-team-select="${esc(t.id)}" aria-pressed="${t.id===workspaceUI.teamId}">${t.id&&t.id!=='all'?rosterPicture(t,true):''}<span>${esc(t.name)}</span><small>${d.players.filter(p=>t.id==='all'||(!p.bond&&(p.teamId||'')===t.id)||p.bond&&Object.values(p.bondStages||{}).includes(t.id)).length} 人</small></button>`).join('')}`;list.querySelectorAll('[data-team-select]').forEach(b=>b.onclick=()=>choose(b.dataset.teamSelect));
 let banner=$('#workspace-team-banner');if(!banner){banner=document.createElement('div');banner.id='workspace-team-banner';panel.prepend(banner)}banner.className='workspace-team-banner';banner.innerHTML=selected?`${rosterPicture(selected,true)}<div><h2>${esc(selected.name)}</h2><small>${selected.active?'参赛中':'已停用'}${selected.coach?' · 教练 '+esc(selected.coach.name):''}</small></div><button class="secondary" data-edit-team="${esc(selected.id)}" ${can('team-update')?'':'disabled'}>编辑队伍资料</button>${workspaceMore(`<button class="danger" data-delete-kind="team" data-delete-id="${esc(selected.id)}">删除队伍</button>`)}`:`<h2>${workspaceUI.teamId==='all'?'全部选手':'未分配选手'}</h2>`;banner.querySelector('[data-edit-team]')?.addEventListener('click',()=>editRoster('team',selected.id));bindRosterDeletes();if($('#player-form [name=teamId]'))$('#player-form [name=teamId]').value=selected?.id||'';
 };
 $('#roster-team').closest('label').hidden=true;$('#roster-team').onchange=()=>choose($('#roster-team').value);choose(workspaceUI.teamId);
 search.oninput=()=>{const q=search.value.trim().toLocaleLowerCase();if(q&&workspaceUI.teamId!=='all'){workspaceUI.teamId='all';$('#roster-team').value='all';draw()}rosterRows()};
}
function workspaceStandings(stageId){
 const d=event.document,key=event.kind==='team'?'teamId':'playerId',points=event.kind==='team'?'teamPoints':'points',incoming=d.settlements.find(s=>s.target===stageId),eligible=(event.kind==='team'?d.teams:d.players).filter(item=>d.stages[0]?.id===stageId||incoming&&Object.hasOwn(incoming.rows,item.id));
 const rows=eligible.map(item=>{const seats=d.matches.filter(m=>m.stageId===stageId&&m.state==='published').flatMap(m=>m.seats.filter(s=>s[key]===item.id));return {id:item.id,name:item.name,games:seats.length,total:seats.reduce((sum,s)=>sum+(Number(s[points])||0),0)+(Number(incoming?.rows[item.id])||0)}}).sort((a,b)=>b.total-a.total);
 rows.forEach((r,i)=>r.rank=i&&rows[i-1].total===r.total?rows[i-1].rank:i+1);return rows;
}
// Exceptions are reviewable; the server still validates eligibility and signs the roster.
function settlementReview(rows, ids, limit, future, unit){
 const playing=rows.filter(r=>r.games>0);
 const selected=playing.filter(r=>ids.has(r.id));
 const omitted=playing.filter(r=>!ids.has(r.id));
 const last=selected.at(-1),first=omitted[0],warnings=[];
 const split=last&&first&&first.total>=last.total;
 if(limit&&selected.length>limit)warnings.push('同分并列，前 '+limit+' 名实际晋级 '+selected.length+' '+unit);
 if(limit&&selected.length<limit)warnings.push('名额 '+limit+'，有成绩且入选的仅 '+selected.length+' '+unit);
 if(split)warnings.push('第 '+first.rank+' 名「'+first.name+'」未选，第 '+last.rank+' 名「'+last.name+'」已选'+(first.total===last.total?'，两者同分':'，请核对名单'));
 if(!omitted.length&&selected.length)warnings.push('有成绩的'+selected.length+' '+unit+'全部晋级');
 if(future>0&&future<4)warnings.push('下一阶段若继续比赛，至少需 4 '+unit+'晋级');
 if(future>=selected.length&&selected.length)warnings.push('下一阶段名额不小于本次晋级数，末轮可填 0');
 const edge=split?'按名单晋级':!last?'待选择':!first?'全部晋级':pt(last.total)+' PT';
 return {warnings,edge,selected,omitted};
}
function settlementWarnings(review){
 return review.warnings.map(text=>`<div>${esc(text)}</div>`).join('');
}
function settle(){
 workspaceContext();const d=event.document,stages=d.stages.filter(s=>!s.locked),initial=stages[0];
 $('#content').innerHTML=`<h1>阶段结算</h1><form id="workspace-settle-form"><div class="card workspace-settlement-settings"><div class="grid"><label>本阶段<select name="source">${options(stages)}</select></label><label>本阶段晋级${event.kind==='team'?'队数':'人数'}<input name="currentCount" type="number" min="0" placeholder="手动勾选"><small id="current-count-hint"></small></label><label>下一阶段<input name="targetName" placeholder="例如半决赛" required maxlength="120"></label><label>下一阶段晋级${event.kind==='team'?'队数':'人数'}<input name="nextAdvanceCount" type="number" min="0" max="10000" value="0" required><small id="next-count-hint"></small></label></div><div class="grid settlement-carry"><label>带入比例<div class="workspace-ratio"><input aria-label="比例分子" name="numerator" type="number" min="0" max="1000" value="1" required><span>/</span><input aria-label="比例分母" name="denominator" type="number" min="1" max="1000" value="2" required></div></label><label>取整方式<select name="roundingMode"><option value="ceil">向上保留 0.1 PT</option><option value="nearest">四舍五入至 0.1 PT</option><option value="floor">向下保留 0.1 PT</option></select></label></div></div><div id="settlement-notes" class="settlement-notes" role="status"></div><div id="workspace-settlement-rows"></div><div class="workspace-savebar card"><div id="workspace-settlement-status" role="status"></div><button type="submit" class="primary" id="workspace-preview">核对结算预览</button></div></form><section id="workspace-settlement-preview"></section><details class="card"><summary>已确认结算 · ${d.settlements.length}</summary>${d.settlements.map(s=>`<p>${esc(d.stages.find(x=>x.id===s.source)?.name)} → ${esc(d.stages.find(x=>x.id===s.target)?.name)} · ${Object.keys(s.rows).length} 个晋级对象 · 已锁定</p>`).join('')||'<p>暂无已确认结算</p>'}</details>`;
 const f=$('#workspace-settle-form');let selected=new Set(),captured=null,version=0,pendingPreview=false;
 const invalidate=()=>{version++;f.hidden=false;captured=null;$('#workspace-settlement-preview').innerHTML=''};
 const refresh=(reset=false)=>{
 invalidate();const source=d.stages.find(s=>s.id===f.elements.source.value),rows=source?workspaceStandings(source.id):[],cutoff=source?.advanceCount||0,pending=d.matches.filter(m=>m.stageId===source?.id&&m.state==='draft'),next=d.stages[d.stages.indexOf(source)+1];
 if(next){f.elements.targetName.value=next.name;f.elements.targetName.readOnly=true}else{if(f.elements.targetName.readOnly)f.elements.targetName.value='';f.elements.targetName.readOnly=false}
 const current=f.elements.currentCount,future=f.elements.nextAdvanceCount;
 const unit=event.kind==='team'?'队':'人';
 if(reset){
  current.readOnly=!!cutoff;
  current.max=Math.max(rows.length,cutoff);
  current.value=cutoff||'';
  future.readOnly=!!next;
  future.value=next?.advanceCount||0;
  selected=new Set(rows.filter(r=>r.games>0&&(!cutoff||r.rank<=cutoff)).map(r=>r.id));
 }
 const limit=cutoff||Number(current.value);
 $('#current-count-hint').textContent=(cutoff?'按阶段规则 · ':limit?'按排名 · ':'手动勾选 · ')+'已选 '+selected.size+' '+unit;
 const hint=()=>$('#next-count-hint').textContent=(next?.name||f.elements.targetName.value.trim()||'下一阶段')+'结束后的名额，末轮填 0';
 hint();f.elements.targetName.oninput=()=>{hint();invalidate()};
 current.oninput=()=>{
  if(cutoff)return;
  selected=new Set(rows.filter(r=>r.games>0&&r.rank<=Number(current.value)).map(r=>r.id));
  refresh();
 };
 const numerator=Number(f.elements.numerator.value),denominator=Number(f.elements.denominator.value),mode=f.elements.roundingMode.value;
 const suggested=r=>{if(!denominator)return '—';const n=r.total*numerator/denominator,v=mode==='floor'?Math.floor(n):mode==='nearest'?Math.sign(n)*Math.floor(Math.abs(n)+.5):Math.ceil(n);return pt(v)};
 let line=false;
 $('#workspace-settlement-rows').innerHTML=`<section class="card workspace-settlement-table"><div class="workspace-section-head"><h2>排名与带入分</h2><small>${limit?'前 '+limit+' 名晋级（同分保留并列）':'勾选晋级对象'}</small></div><div class="table-scroll"><table><thead><tr><th>晋级</th><th>排名</th><th>${event.kind==='team'?'队伍':'选手'}</th><th>半庄</th><th>本阶段竞技 PT</th><th>建议带入 PT</th><th>状态</th></tr></thead><tbody>${rows.map(r=>{let marker='';if(limit&&!line&&r.rank>limit){line=true;marker='<tr class="workspace-cutoff"><td colspan="7">晋级线 · 前 '+limit+' 名</td></tr>'}const checked=selected.has(r.id);return marker+`<tr><td><input type="checkbox" name="ids" value="${esc(r.id)}" aria-label="${esc(r.name)}晋级" ${checked?'checked':''} ${cutoff||!r.games?'disabled':''}></td><td>${r.rank}</td><td><strong>${esc(r.name)}</strong></td><td>${r.games}</td><td>${pt(r.total)}</td><td>${checked?suggested(r):'—'}</td><td>${!r.games?'<span class="tag">暂无战果</span>':checked?'晋级':'未晋级'}</td></tr>`}).join('')||'<tr><td colspan="7">暂无可结转对象</td></tr>'}</tbody></table></div></section>${pending.length?`<details class="card workspace-blockers" open><summary>${pending.length} 场尚未发布，暂不能结算</summary>${pending.map(m=>`<button type="button" class="secondary" data-settlement-match="${esc(m.id)}">${esc(m.date)} · ${esc(tableName(m.number))} · ${esc(m.time)} →</button>`).join('')}</details>`:''}`;
 const updateWarnings=()=>{
  const review=settlementReview(rows,selected,limit,Number(future.value),unit);
  $('#settlement-notes').innerHTML=settlementWarnings(review);
 };
 updateWarnings();
 future.oninput=()=>{invalidate();updateWarnings()};
 $('#workspace-preview').disabled=pendingPreview||!source||pending.length>0||selected.size<4;
 $('#workspace-settlement-status').textContent=pending.length?'请先发布或取消待处理对局':selected.size<4?'下一阶段至少需要 4 个有成绩的对象':'已选 '+selected.size+' 个晋级对象';
 f.querySelectorAll('[name=ids]').forEach(el=>el.onchange=()=>{current.value='';el.checked?selected.add(el.value):selected.delete(el.value);refresh()});f.querySelectorAll('[data-settlement-match]').forEach(b=>b.onclick=()=>workspaceGo('schedule',b.dataset.settlementMatch));
 };
 f.elements.source.onchange=()=>refresh(true);['numerator','denominator','roundingMode'].forEach(name=>f.elements[name].oninput=()=>refresh());refresh(true);
 f.onsubmit=async e=>{e.preventDefault();const button=$('#workspace-preview'),stamp=version;if(pendingPreview||button.disabled)return;pendingPreview=true;button.disabled=true;try{const values=new FormData(f),source=values.get('source'),next=d.stages[d.stages.findIndex(s=>s.id===source)+1],revision=event.revision,id=event.id;
 const result=await api('/api/events/'+id+'/',{action:'settlement-preview',revision,source,...(next?{target:next.id}:{targetName:values.get('targetName'),nextAdvanceCount:Number(values.get('nextAdvanceCount'))}),numerator:Number(values.get('numerator')),denominator:Number(values.get('denominator')),roundingMode:values.get('roundingMode'),ids:[...selected]});if(page!=='settle'||event.id!==id||!f.isConnected||stamp!==version||revision!==event.revision)return;const p=result.preview;
 const target=p.createdStage||next,origin=d.stages.find(s=>s.id===source);
 const unit=event.kind==='team'?'队':'人',roster=new Set(p.rows.map(r=>r.id));
 if(roster.size!==selected.size||roster.size!==p.rows.length||p.rows.some(r=>!selected.has(r.id)))throw Error('晋级名单与预览不一致，请重新核对');
 const check=settlementReview(workspaceStandings(source),roster,Number(values.get('currentCount')),target.advanceCount||0,unit);
 captured={...result,id,revision};f.hidden=true;
 const ranks=new Map(check.selected.map(r=>[r.id,r.rank]));
 $('#workspace-settlement-preview').innerHTML=`<section class="card settlement-review">
 <div class="workspace-section-head"><h2>${esc(origin.name)} → ${esc(target.name)}</h2><small>${target.advanceCount?'下一阶段前 '+target.advanceCount+' 名晋级':'下一阶段不设晋级线'}</small></div>
 <div class="settlement-facts">
 <div><small>晋级名单</small><strong>${roster.size} / ${check.selected.length+check.omitted.length} ${unit}</strong></div>
 <div><small>晋级线</small><strong>${check.edge}</strong></div>
 <div><small>带入比例</small><strong>${p.numerator} / ${p.denominator}</strong></div>
 <div><small>取整方式</small><strong>${esc(f.elements.roundingMode.selectedOptions[0].textContent)}</strong></div>
 </div>
 <div class="settlement-notes" role="status">${settlementWarnings(check)}</div>
 <form id="workspace-commit"><div class="table-scroll"><table><thead><tr><th>排名</th><th>${event.kind==='team'?'队伍':'选手'}</th><th>来源 PT</th><th>建议带入</th><th>最终带入</th><th>备注（选填）</th></tr></thead><tbody>${p.rows.map(r=>`<tr><td>${ranks.get(r.id)}</td><td>${esc(r.name)}</td><td>${pt(r.source)}</td><td>${pt(r.suggested)}</td><td><input aria-label="${esc(r.name)}最终带入" name="v-${esc(r.id)}" type="number" step="0.1" value="${pt(r.suggested)}" required></td><td><input name="r-${esc(r.id)}" maxlength="120" aria-label="${esc(r.name)}备注" placeholder="选填"></td></tr>`).join('')}</tbody></table></div>
 ${check.omitted.length?`<div class="settlement-omitted">未晋级 · ${check.omitted.length} ${unit}　${check.omitted.map(r=>esc(r.name)).join('、')}</div>`:''}
 <div class="settlement-notes" id="settlement-edits" aria-live="polite"></div>
 <div class="workspace-savebar"><div><strong>确认后锁定${esc(origin.name)}</strong><small>锁定后无法直接修改本阶段成绩和晋级名单</small></div><button type="button" class="secondary" id="workspace-revise">返回调整</button><button type="submit" class="primary">确认晋级 ${roster.size} ${unit}并锁定</button></div></form></section>`;
 const commit=$('#workspace-commit');
 commit.oninput=()=>{
  const changes=[];
  for(const r of p.rows){
   const el=commit.elements.namedItem('v-'+r.id);
   const edited=el.validity.valid&&Math.round(el.valueAsNumber*10)!==r.suggested;
   el.classList.toggle('carry-edited',edited);
   if(edited)changes.push(r.name+'　'+pt(r.suggested)+' → '+el.value+' PT');
  }
  $('#settlement-edits').textContent=changes.length?'手动调整 '+changes.length+' 项 · '+changes.join('；'):'';
 };
 $('#workspace-revise').onclick=invalidate;$('#workspace-settlement-preview').scrollIntoView({block:'nearest'});
 form('workspace-commit',async values=>{if(!captured)throw Error('请重新生成结算预览');const overrides={};p.rows.forEach(r=>{const value=Math.round(Number(values.get('v-'+r.id))*10);if(value!==r.suggested)overrides[r.id]={value,reason:values.get('r-'+r.id)}});await api('/api/events/'+captured.id+'/',{action:'settlement-commit',revision:captured.revision,token:captured.token,overrides});await load(captured.id);notice('结算已完成，源阶段已锁定')});
 }catch(err){notice(err.message,true)}finally{
  pendingPreview=false;
  if(button.isConnected){if(version!==stamp&&!captured)refresh();else button.disabled=false}
 }};
}
function workspaceScoreSequence(m){
 const rows=event.document.matches.filter(x=>x.date===m.date&&String(x.number)===String(m.number)&&x.stageId===m.stageId&&x.state!=='cancelled').sort((a,b)=>a.time.localeCompare(b.time)||String(a.id).localeCompare(String(b.id)));
 const index=rows.findIndex(x=>x.id===m.id);
 const following=rows.slice(index+1).find(x=>x.state==='draft'&&!x.readOnly&&!event.document.stages.find(s=>s.id===x.stageId)?.locked);
 return {rows,index,following};
}
function workspaceScoreNavigation(m,toolbar){
 const {rows,index}=workspaceScoreSequence(m),strip=document.createElement('nav');strip.className='score-sequence';strip.setAttribute('aria-label','同桌半庄顺序');
 strip.innerHTML=rows.map((x,i)=>`<button type="button" class="secondary ${x.id===m.id?'is-current':''}" data-score-match="${esc(x.id)}" ${x.id===m.id?'aria-current="step"':''}><strong>${esc(x.time)}</strong><span>第${i+1}半庄 · ${x.id===m.id?'当前':x.state==='published'?'已发布':x.readOnly||event.document.stages.find(s=>s.id===x.stageId)?.locked?'只读':workspaceStatus(x)}</span></button>`).join('');
 toolbar.after(strip);strip.querySelectorAll('button').forEach(b=>b.onclick=async()=>{if(b.dataset.scoreMatch===m.id)return;if(!await workspaceCanLeave()||!await resourceCanLeave())return;opened=b.dataset.scoreMatch;render()});
 toolbar.querySelector('p')?.append(document.createTextNode(' · 第'+(index+1)+'半庄 / 共'+rows.length+'半庄'));
}
async function workspaceSaveScore(m,body){
 if(workspaceUI.busy)throw Error('正在保存，请稍候');
 const f=$('#score-form'),next=f.dataset.next==='1';delete f.dataset.next;
 if([...document.querySelectorAll('#lineup-form select,select[form="lineup-form"]')].some((s,i)=>s.value!==(m.seats[i]?.playerId||'')))throw Error('请先保存出战名单，再保存比分');
 const {following}=workspaceScoreSequence(m);
 workspaceUI.busy=true;
 try{await api('/api/events/'+event.id+'/',{action:m.state==='published'?'correct':'score',revision:event.revision,...body});workspaceUI.dirty=false;if(next&&following)opened=following.id;await load(event.id);notice(m.state==='published'?'更正已发布':next&&!following?'草稿已保存，同桌暂无下一场待录分':'草稿已保存，尚未发布')}finally{workspaceUI.busy=false}
}
function workspaceScore(m){
 const content=$('#content'),f=$('#score-form');if(!f)return;
 workspaceUI.dirty=false;content.classList.add('workspace-score');const heading=content.querySelector('h1');heading.textContent='比分录入';const toolbar=document.createElement('div');toolbar.className='workspace-score-toolbar';heading.after(toolbar);toolbar.append($('#back'));$('#back').onclick=async()=>{if(!await workspaceCanLeave())return;opened=null;render();requestAnimationFrame(()=>window.scrollTo(0,workspaceUI.scheduleScroll||0))};const meta=content.querySelector(':scope>p');if(meta){meta.textContent=m.date+' · '+tableName(m.number)+' · '+m.time+' · '+(m.state==='published'?'已发布，可更正':'未发布');toolbar.append(meta)}toolbar.append($('#match-resources-shortcut'));
 workspaceScoreNavigation(m,toolbar);
 $('#match-resources-shortcut').onclick=async()=>{if(await workspaceCanLeave())openResources(m.id)};
 const lineup=$('#lineup-form'),lineupCard=lineup.closest('.card'),seats=[...f.querySelectorAll('.four>.seat')],selectors=[...lineup.querySelectorAll('select')];
 seats.forEach((seat,i)=>{const label=selectors[i].closest('label');if(label.firstChild?.nodeType===3)label.firstChild.textContent=event.kind==='team'?team(m.seats[i].teamId):'出战选手';selectors[i].setAttribute('form','lineup-form');seat.querySelector('h3')?.remove();seat.prepend(label);const wind=document.createElement('span');wind.className='workspace-score-wind';wind.textContent='东南西北'[i];seat.prepend(wind);const output=document.createElement('p');output.className='workspace-score-pt';if(m.seats[i].points===undefined)output.classList.add('score-no-pt');output.textContent=m.seats[i].points!==undefined?'已保存 PT '+pt(m.seats[i].points):'尚未保存';seat.append(output)});
 lineupCard.classList.add('workspace-lineup-actions');lineupCard.hidden=m.seats.every(s=>s.playerId);lineupCard.querySelector('h2')?.remove();lineup.querySelector('.four')?.remove();f.querySelector('.four').after(lineupCard);
 const submit=f.querySelector('fieldset>button:not([type]),fieldset>button[type=submit]');if(submit){submit.textContent=m.state==='published'?'保存更正并重新发布':'保存草稿';submit.className='secondary';submit.dataset.saveScore='1'}
 const bar=document.createElement('div');bar.className='workspace-score-footer';f.append(bar);
 const status=document.createElement('div');status.className='score-save-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.innerHTML='<span class="score-save-symbol" aria-hidden="true"></span><div><strong></strong><small></small></div>';bar.append(status);
 f.querySelectorAll('input[type=number]').forEach(el=>{el.inputMode='decimal';el.autocomplete='off'});
 const dirtyNote=$('#score-dirty');dirtyNote.hidden=true;
 const updateSaveStatus=()=>{
  const locked=event.document.stages.find(s=>s.id===m.stageId)?.locked,readonly=locked||m.readOnly||m.state==='cancelled';
  const invalid=$('#workspace-score-total')?.classList.contains('invalid'),changed=workspaceUI.dirty,hasScores=m.seats.every(s=>'score' in s);
  const lineupChanged=selectors.some((el,i)=>el.value!==(m.seats[i]?.playerId||''));
  const mode=readonly?'readonly':invalid?'invalid':changed||!hasScores?'dirty':m.state==='published'?'published':'saved';
  const messages={readonly:['本场只读','阶段已锁定或本场不可编辑。'],invalid:['点数校验未通过',$('#workspace-score-total')?.textContent||'请检查终局点数。'],dirty:[changed?'有未保存的修改':'比分尚未保存',lineupChanged?'请先保存出战名单，再核对并保存比分。':m.state==='published'?'保存更正后将重新发布赛果。':'请先保存草稿，再发布赛果。'],saved:['草稿已保存，尚未发布','确认无误后发布，观众端才会更新。'],published:['赛果已发布','当前显示已发布的比分。']};
  bar.dataset.state=mode;status.querySelector('strong').textContent=messages[mode][0];status.querySelector('small').textContent=messages[mode][1];status.querySelector('.score-save-symbol').textContent=['saved','published'].includes(mode)?'✓':readonly?'—':'!';
  if(submit){submit.classList.toggle('primary',mode==='dirty'&&!workspaceScoreSequence(m).following);submit.classList.toggle('secondary',mode!=='dirty'||!!workspaceScoreSequence(m).following);if(readonly)submit.disabled=true}
  if($('#publish'))$('#publish').disabled=readonly||invalid||changed||!hasScores||lineupChanged||!can('publish');
 };
 const statusObserver=new MutationObserver(()=>{if(!f.isConnected){statusObserver.disconnect();return}updateSaveStatus()});statusObserver.observe(dirtyNote,{childList:true,subtree:true,characterData:true});

 const sequence=workspaceScoreSequence(m),nextHint=document.createElement('div');nextHint.className='score-next-hint';nextHint.textContent=sequence.following?'下一场：'+tableName(m.number)+' · '+sequence.following.time+' · 第'+(sequence.rows.indexOf(sequence.following)+1)+'半庄':'同桌暂无下一场待录分';if(m.state==='draft')bar.append(nextHint);
 if(submit)bar.append(submit);
 if(m.state==='draft'){const next=document.createElement('button');next.type='button';next.className='primary';next.dataset.scoreNext='1';next.textContent='保存并进入下一场 →';next.hidden=!sequence.following;next.onclick=()=>{if(!f.reportValidity())return;f.dataset.next='1';f.requestSubmit(submit)};bar.append(next);const publish=$('#publish');if(publish){publish.textContent='发布赛果';bar.append(publish);publish.type='button'}}
 const cancel=$('#cancel');if(cancel){const more=document.createElement('details');more.className='workspace-more';more.innerHTML='<summary>更多操作</summary>';more.append(cancel);bar.before(more)}
 const total=document.createElement('div');total.id='workspace-score-total';total.setAttribute('role','status');total.className='workspace-score-total';f.querySelector('.four').after(total);
 const check=()=>{const inputs=[...f.querySelectorAll('[name^=score]')].filter(x=>x.type==='number'),values=inputs.map(x=>x.value===''?NaN:Number(x.value)),sum=values.reduce((a,b)=>a+b,0),target=m.rule.start*4,short=Number.isFinite(sum)&&sum===Math.floor(target/100),valid=values.every(Number.isInteger)&&(sum===target||short);total.classList.toggle('invalid',!valid);total.textContent=!Number.isFinite(sum)?'请补齐四个终局点数':`${valid?'✓ 点数合计正确':'点数合计不符'}　${(short?sum*100:sum).toLocaleString()} / ${target.toLocaleString()}${short?'（省略两位，按 ×100 保存）':!valid?' · 差额 '+(sum-target).toLocaleString():''}`;bar.querySelectorAll('button').forEach(b=>{if(b.id!=='publish')b.disabled=!valid||!can(m.state==='published'?'correct':'score')});updateSaveStatus();};
 f.addEventListener('input',()=>{workspaceUI.dirty=true;check()});selectors.forEach(s=>s.addEventListener('change',()=>{workspaceUI.dirty=true;lineupCard.hidden=false;if($('#publish'))$('#publish').disabled=true;$('#score-dirty').textContent='名单已修改，请先保存出战名单。';updateSaveStatus()}));
 if(workspaceUI.pendingScores?.id===m.id){workspaceUI.pendingScores.values.forEach((value,i)=>{f.elements['score'+i].value=value});workspaceUI.dirty=workspaceUI.pendingScores.dirty;workspaceUI.pendingScores=null;if(workspaceUI.dirty&&$('#publish'))$('#publish').disabled=true;}
 mobileScorePad(f,total,m);
 check();
}

function overviewEditPanel(panel,title){
 if(!panel)return;
 const parent=panel.parentNode,next=panel.nextSibling,wasOpen=panel.open;
 const dialog=document.createElement('dialog');dialog.className='overview-venue-dialog overview-edit-dialog';dialog.setAttribute('aria-label',title);
 dialog.innerHTML='<div class="overview-hub-title"><h2>'+esc(title)+'</h2><button type="button" class="secondary">关闭</button></div>';
 panel.hidden=false;panel.open=true;dialog.append(panel);document.body.append(dialog);
 const closeSettings=async()=>{if(await settingsCanLeave(dialog))dialog.close()};dialog.querySelector('button').onclick=closeSettings;dialog.addEventListener('cancel',e=>{e.preventDefault();closeSettings()});settingsTrack();dialog.onclose=()=>{parent.insertBefore(panel,next);panel.open=wasOpen;panel.hidden=true;dialog.remove()};dialog.showModal();
}
function workspaceOverviewSettings(){
 const host=document.querySelector('.workspace-dashboard-grid');if(!host)return;
 host.classList.add('overview-command-grid');host.lastElementChild.remove();
 const d=event.document,stages=d.stages,current=stages.find(s=>!s.locked)||stages.at(-1);
 const column=document.createElement('div');column.className='overview-settings-column';host.append(column);
 const settings=document.createElement('section');settings.className='card overview-settings-hub';
 settings.innerHTML=`<small class="overview-scope-label">当前赛事</small><div class="overview-event-heading"><h3 class="overview-event-name">${esc(event.name)}</h3><span class="tag">${event.public?'已公开':'未公开'}</span></div><section class="overview-direct-section overview-logo-line"><h3>赛事 Logo</h3><div class="overview-direct-row"><div class="overview-brand-row event-logo-preview"><img src="/brand/events/${event.id}/logo?v=${event.revision}" width="64" height="64" alt="赛事 Logo"><div><strong>${d.eventLogo?'独立赛事 Logo':'沿用场馆 Logo'}</strong><small>仅用于当前赛事展示</small></div></div>${can('event-logo')?`<div class="overview-direct-actions"><button type="button" class="secondary" id="overview-change-logo">更换 Logo</button><button type="button" class="secondary" id="overview-reset-logo" ${d.eventLogo?'':'disabled'}>恢复场馆 Logo</button></div>`:''}</div></section><section class="overview-direct-section overview-stage-line"><div class="overview-hub-title"><h3><span class="overview-stage-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="11" width="4" height="10" rx="1"/><rect x="10" y="3" width="4" height="18" rx="1"/><rect x="17" y="7" width="4" height="14" rx="1"/></svg></span>比赛阶段</h3><button type="button" class="secondary" id="overview-edit-stages">${can('stage-update')?'管理阶段':'查看阶段'}</button></div><div class="overview-stage-track">${stages.map((s,i)=>`${i?'<span aria-hidden="true">→</span>':''}<span class="overview-stage-pill ${s.id===current?.id?'is-current':''}">${esc(s.name)}</span>`).join('')||'<small>尚未设置阶段</small>'}</div><p class="overview-muted">当前阶段：${esc(current?.name||'尚未设置')} · ${event.archived?'已归档':event.completed?'已结束':current?.locked?'已结算':'进行中'}</p></section>`;
 column.append(settings);
 const stage=document.querySelector('.workspace-stage-settings'),logo=document.querySelector('#event-logo-form')?.closest('details');
 for(const panel of [stage,logo])if(panel){panel.hidden=true;settings.append(panel)}
 click('#overview-edit-stages',()=>overviewEditPanel(stage,'管理阶段'));
 click('#overview-change-logo',()=>overviewEditPanel(logo,'更换赛事 Logo'));
 click('#overview-reset-logo',()=>document.querySelector('#reset-event-logo')?.click());
 const venue=document.querySelector('.overview-default-logo');
 if(venue){const name=venue.querySelector('[name=name]')?.value||'',english=venue.querySelector('[name=english]')?.value||'';const card=document.createElement('section');card.className='card overview-venue-card';card.innerHTML=`<small class="overview-scope-label">场馆</small><div class="overview-direct-row"><div class="overview-brand-row"><img src="/brand/logo" width="64" height="64" alt="场馆 Logo"><div><strong>${esc(name)}</strong><small>${esc(english)}</small></div></div><button type="button" class="secondary" id="overview-edit-venue">编辑场馆</button></div><p class="overview-muted">场馆名称与默认 Logo，对本场馆赛事生效。</p>`;settings.prepend(card);click('#overview-edit-venue',()=>overviewEditPanel(venue,'场馆设置'))}
 const createSource=document.querySelector('#new-event');
 if(createSource&&!createSource.hidden){const create=document.createElement('button');create.type='button';create.className='primary overview-create-event';create.textContent='＋ 新建赛事';create.onclick=()=>createSource.click();settings.querySelector('.overview-event-heading').append(create)}
 const tools=document.querySelector('#overview-tools');tools.classList.add('overview-tools-compact');const title=tools.querySelector('h2');if(title)title.textContent='赛事管理';
 const icons=['<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>','<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4"/>','<path d="M12 3v9h9A9 9 0 1 1 9 3m6 0a9 9 0 0 1 6 6h-6V3Z"/>'];
 document.querySelectorAll('.overview-dashboard .workspace-metrics>article').forEach((card,i)=>{const icon=document.createElement('span');icon.className='overview-metric-icon';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+icons[i]+'</svg>';card.prepend(icon)});
 const todo=host.firstElementChild;todo.classList.add('overview-tasks');todo.querySelector('h2')?.insertAdjacentHTML('afterbegin','<span class="overview-task-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 9a6 6 0 0 1 12 0v6l2 3H4l2-3V9Zm4 12h4M12 1v2"/></svg></span>');
 if(event.completed||event.archived){todo.innerHTML='<h2>赛事已结束</h2><p class="overview-complete">✓ 本赛季已完成</p><p>查看赛程战果或导出赛事海报。</p><div class="actions"><button type="button" class="secondary" id="overview-results">查看赛程战果</button><a class="button" href="/manage/posters/?event='+encodeURIComponent(event.id)+'">海报中心</a></div>';click('#overview-results',()=>workspaceGo('schedule'))}
}
function mobileScorePad(form,total,m){
 const inputs=Array.from({length:4},(_,i)=>form.elements['score'+i]);
 if(inputs.some(x=>!x||x.matches(':disabled'))||!can(m.state==='published'?'correct':'score'))return;
 const small=matchMedia('(max-width:900px)');
 const row=document.createElement('div');
 row.className='score-keys';
 row.innerHTML='<button type="button" data-step="-1">上一位</button><button type="button" data-sign>＋ / −</button><button type="button" data-fill>补足北家</button><button type="button" data-step="1">下一位</button>';
 total.after(row);
 let current=0;
 const select=i=>{
  if(i===4){inputs[current].blur();return}
  current=i;inputs[i].focus();inputs[i].select();
 };
 const update=()=>{
  const values=inputs.slice(0,3).map(x=>x.value===''?NaN:Number(x.value));
  const rest=m.rule.start*4-values.reduce((s,n)=>s+n,0);
  const fill=row.querySelector('[data-fill]');
  fill.disabled=!values.every(Number.isInteger)||values.every(n=>Math.abs(n)<1000);
  fill.textContent=fill.disabled?'补足北家':'北 '+rest.toLocaleString();
  fill.title='按完整点数补足北家';
  row.querySelector('[data-step="-1"]').disabled=current===0;
  row.querySelector('[data-step="1"]').textContent=current===3?'完成':'下一位';
  inputs.forEach((input,i)=>input.closest('.seat').classList.toggle('score-current',current===i));
 };
 const write=(input,n)=>{
  input.value=n;input.dispatchEvent(new Event('input',{bubbles:true}));
 };
 inputs.forEach((input,i)=>{
  input.inputMode='numeric';input.enterKeyHint=i===3?'done':'next';
  input.addEventListener('focus',()=>{current=i;update();if(small.matches)input.select()});
  input.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&!e.isComposing&&small.matches){e.preventDefault();select(i+1)}
  });
  input.addEventListener('input',e=>{
   if(!small.matches||e.inputType!=='insertText'||i===3)return;
   if(/^-?\d{5}$/.test(input.value)&&input.value.endsWith('00'))select(i+1);
  });
 });
 row.onpointerdown=e=>e.preventDefault();
 row.onclick=e=>{
  const btn=e.target.closest('button');if(!btn||btn.disabled)return;
  if(btn.dataset.step)return select(current+Number(btn.dataset.step));
  if(btn.hasAttribute('data-sign')){
   const input=inputs[current];
   if(input.value!=='')write(input,-Number(input.value));
   input.focus();return;
  }
  const value=m.rule.start*4-inputs.slice(0,3).reduce((sum,x)=>sum+Number(x.value),0);
  if(inputs[3].value!==''&&Number(inputs[3].value)!==m.rule.start&&Number(inputs[3].value)!==value&&!confirm('将北家点数改为 '+value.toLocaleString()+'？'))return;
  write(inputs[3],value);select(3);
 };
 form.addEventListener('input',update);update();
}
