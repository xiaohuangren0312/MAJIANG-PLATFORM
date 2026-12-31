(() => {
function lineupPublicationSettings(){
 if(event.kind!=='team'||event.archived||event.document.archiveRevision||event.document.historySnapshot||!can('coach-manage'))return;
 const panel=document.createElement('details');
 panel.className='card';
 panel.innerHTML=`<summary>出战名单公布设置</summary><form id="lineup-publication-form"><label>当天首场前多少分钟公布<input name="minutes" type="number" min="0" max="10080" step="1" required value="${esc(event.document.lineupLeadMinutes??120)}"></label><button type="submit">保存公布设置</button></form>`;
 $('#content').append(panel);
 form('lineup-publication-form',async fields=>{
  const selected=event;
  await api('/api/coach/lineups/'+selected.id+'/',{revision:selected.revision,lineupLeadMinutes:Number(fields.get('minutes'))});
  if(event===selected){await load(selected.id);notice('出战名单公布设置已保存')}
 });
}
function renderStageSettings(){const d=event.document;$('#content').innerHTML=`<div class="overview-heading"><div class="overview-heading-copy"><div class="eyebrow">TOURNAMENT</div><h1>${esc(event.name)}</h1><p>${event.kind==='team'?'团体赛':'个人赛'} · ${event.isTest?'测试赛事':'正式赛事'} · ${event.archived?'已归档':event.completed?'已结束':'进行中'} · <span class="tag">${event.public?'已公开':'赛事草稿'}</span></p></div><div class="actions overview-heading-actions"><button class="primary" id="visibility">${event.public?'设为不公开':'公开赛事'}</button><a target="_blank" href="/#home?event=${event.id}">查看观众端</a></div></div><div class="card"><h2>阶段管理</h2>${d.stages.map(s=>`<form data-stage-edit="${s.id}"><div class="grid"><label>阶段名称<input name="name" value="${esc(s.name)}" required ${s.locked?'disabled':''}></label><label>晋级至前几名<input name="advanceCount" type="number" min="0" value="${s.advanceCount||0}" ${s.locked?'disabled':''}></label></div><button ${s.locked?'disabled':''}>${s.locked?'已结算锁定':'保存阶段设置'}</button>${!s.locked&&can('stage-delete')?`<button class="danger" type="button" data-delete-stage="${esc(s.id)}">删除阶段</button>`:''}</form>`).join('')}</div>`;document.querySelectorAll('[data-stage-edit]').forEach(f=>{f.onsubmit=async e=>{e.preventDefault();try{const values=new FormData(f);await settingsSave(f,()=>command('stage-update',{id:f.dataset.stageEdit,name:values.get('name'),advanceCount:Number(values.get('advanceCount')),tableNumbers:values.getAll('tableNumbers').map(Number)}))}catch(e){notice(e.message,true)}}});document.querySelectorAll('[data-delete-stage]').forEach(b=>b.onclick=async()=>{if(!confirm('删除此阶段？有关联数据时会阻止删除。'))return;try{await command('stage-delete',{id:b.dataset.deleteStage})}catch(e){notice(e.message,true)}});click('#visibility',()=>command('visibility',{public:!event.public}))}
function overview(){
 workspaceContext();renderStageSettings();const d=event.document,stage=d.stages.find(s=>!s.locked)||d.stages.at(-1),matches=d.matches.filter(m=>m.state!=='cancelled'),days=[...new Set(matches.map(m=>m.date))].sort(),today=scheduleToday(),day=days.find(x=>x>=today)||days.at(-1),current=matches.filter(m=>m.stageId===stage?.id),stageCard=$('[data-stage-edit]')?.closest('.card');
 const published=current.filter(m=>m.state==='published').length;
 const section=document.createElement('div');section.className='overview-dashboard';section.innerHTML=`<div class="workspace-metrics"><article class="card"><small>当前阶段</small><strong>${esc(stage?.name||'尚未设置')}</strong><span class="tag">${event.archived?'已归档':event.completed?'已结束':stage?.locked?'已结算':'进行中'}</span></article><article class="card"><small>最近比赛日</small><strong>${esc(day||'尚未安排')}</strong><span>${day?matches.filter(m=>m.date===day).length:0} 场对局</span></article><article class="card"><small>本阶段进度</small><strong>${published} <em>/ ${current.length} 场已发布</em></strong><progress class="stage-progress" value="${published}" max="${current.length||1}" aria-label="本阶段已发布场次"></progress><span>${event.kind==='team'?d.teams.length+' 支队伍 · ':''}${d.players.length} 名选手</span></article></div><div class="workspace-dashboard-grid"><section class="card"><h2>待处理事项</h2>${workspaceTodoMarkup(matches,today)}</section><section class="card"><h2>赛事设置</h2><dl class="workspace-facts"><dt>公开状态</dt><dd>${event.public?'已公开':'赛事草稿'}</dd><dt>赛事类型</dt><dd>${event.kind==='team'?'团体赛':'个人赛'}</dd><dt>名单规模</dt><dd>${d.players.length} 人</dd></dl><button type="button" class="secondary" id="workspace-stages">编辑阶段</button></section></div>`;$('.overview-heading').after(section);
 if(stageCard){const details=document.createElement('details');details.className='workspace-stage-settings';stageCard.before(details);details.innerHTML='<summary>阶段设置</summary>';details.append(stageCard)}
 click('#workspace-stages',()=>{const el=$('.workspace-stage-settings');if(el){el.open=true;el.scrollIntoView({block:'nearest'})}});
 bindWorkspaceTodos(matches,today);
 eventBrandPanel();
 workspaceOverviewSettings();
 eventTableSettings();
 lineupPublicationSettings();
}
function eventBrandPanel(){
 if(!can('event-logo'))return;
 const panel=document.createElement('details');panel.className='card';panel.innerHTML=`<summary>赛事 Logo</summary><p>未单独设置时，使用所属场馆的 Logo。</p><form id="event-logo-form"><div class="event-logo-preview"><img src="/brand/events/${event.id}/logo?v=${event.revision}" width="72" height="72" alt="当前赛事Logo"><span>${event.document.eventLogo?'使用独立赛事 Logo':'使用场馆 Logo'}</span>${accountAdmin?'<button type="button" class="secondary" id="change-venue-logo">更换场馆 Logo</button>':''}</div><label>PNG / JPEG / WebP，最多5MB<input type="file" name="image" accept="image/png,image/jpeg,image/webp" required></label><button>保存赛事 Logo</button>${event.document.eventLogo?'<button type="button" class="secondary" id="reset-event-logo">恢复使用场馆 Logo</button>':''}</form>`;$('#content').append(panel);
 const save=async body=>{const id=event.id;body.set('revision',event.revision);const csrf=HqlUI.csrf();const response=await fetch('/api/events/'+id+'/logo/',{method:'POST',headers:{'X-CSRFToken':csrf},body});const result=await response.json();if(!response.ok)throw Error(result.error||'保存失败');await load(id);notice(body.get('remove')==='1'?'已恢复使用场馆 Logo':'赛事 Logo 已更新')};
 click('#change-venue-logo',openVenueLogo);
 form('event-logo-form',save);click('#reset-event-logo',()=>{const body=new FormData();body.set('remove','1');return save(body)});
}
function openVenueLogo(){
 if(!accountAdmin)return;
 const panel=document.querySelector('.overview-default-logo');
 if(panel){panel._returnPanel=document.querySelector('#event-logo-form')?.closest('details');openOperationDrawer(panel,'场馆设置',{restoreHidden:true});}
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
function workspaceTodoMarkup(matches,today){return Object.entries(workspaceTaskLabels)
 .map(([key,label])=>({key,label,n:matches.filter(m=>workspaceTaskMatches(m,key,today)).length}))
 .sort((a,b)=>Number(b.n>0)-Number(a.n>0))
 .map(({key,label,n})=>{return `<div class="workspace-todo task-${key}"><strong>${n}</strong><span>${label}<small>${key==='today'?today:key==='overdue'?'今天之前的未完成对局':'含今天，按每半庄安排'}</small></span><button class="secondary" data-task="${key}" ${n?'':'disabled'}>${key==='comment'?'安排解说':'查看对局'} →</button></div>`}).join('')+'<p class="task-footnote">未来未开赛场次不计入录分待办</p>'}
function bindWorkspaceTodos(){
 document.querySelectorAll('[data-task]').forEach(button=>{
  button.onclick=()=>openScheduleTask(button.dataset.task);
 });
}

Object.assign(window, { overview });
})();
