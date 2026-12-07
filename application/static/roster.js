function rosterPicture(row,isTeam=false){
 if(row.imageUrl)return `<img class="roster-picture ${isTeam?'team-picture':''}" src="${esc(row.imageUrl)}" alt="${esc(row.name)}${isTeam?'队标':'头像'}" loading="lazy">`;
 return isTeam?`<span class="roster-picture team-picture roster-placeholder" style="background:${esc(row.color)}" aria-label="${esc(row.name)}代表色">${esc(row.name.slice(0,2))}</span>`:`<img class="roster-picture" src="/assets/player-default.png" alt="${esc(row.name)}默认头像" loading="lazy">`;
}
function legacyRoster(){
 const d=event.document;
 $('#content').innerHTML=`<h1>队伍与选手</h1><div class="grid">${event.kind==='team'?`<div class="card"><h2>队伍管理</h2><form id="team-form"><label>队伍名称<input name="name" required maxlength="120"></label><button>添加队伍</button></form><div>${d.teams.map(t=>`<div class="roster-team"><span class="roster-identity">${rosterPicture(t,true)}<span>${esc(t.name)} <small>${t.active?'参赛中':'已停用'} · ${d.players.filter(p=>!p.bond&&p.teamId===t.id).length}人</small>${t.coach?`<small>教练：${esc(t.coach.name)}</small>`:''}</span></span><span class="roster-row-actions"><button class="secondary" data-edit-team="${t.id}">编辑 / 队标</button><button class="danger" data-delete-kind="team" data-delete-id="${esc(t.id)}">删除</button></span></div>`).join('')}</div></div>`:''}<div class="card"><h2>选手报名</h2><form id="player-form"><label>姓名 / 昵称<input name="name" required maxlength="120"></label>${event.kind==='team'?`<label>所属队伍<select name="teamId"><option value="">暂未分配</option>${options(d.teams.filter(t=>t.active))}</select></label>`:''}<button>添加选手</button></form></div></div>${event.kind==='team'?`<div class="card"><h2>录入羁绊选手</h2><form id="bond-form"><label>已有羁绊选手<select name="id"><option value="">新建羁绊选手</option>${options(d.players.filter(p=>p.bond))}</select></label><label>新选手姓名<input name="name" maxlength="120"></label><label>报名阶段<select name="stageId">${options(d.stages.filter(s=>!s.locked))}</select></label><label>代表队伍<select name="teamId">${options(d.teams.filter(t=>t.active))}</select></label><button>登记羁绊选手</button></form></div>`:''}<div class="card"><h2>参赛名单</h2><div class="grid"><label>搜索姓名或编号<input id="roster-search" type="search" placeholder="输入姓名或报名编号"></label><label>参赛状态<select id="roster-status"><option value="all">全部</option><option value="active">参赛中</option><option value="inactive">已停用</option></select></label>${event.kind==='team'?`<label>当前所属队伍<select id="roster-team"><option value="all">全部队伍</option><option value="">未分配</option>${options(d.teams)}</select></label>`:''}</div><p id="roster-count" class="muted"></p><div class="table-scroll"><table><thead><tr><th>编号</th><th>选手</th><th>队伍</th><th>状态</th><th>操作</th></tr></thead><tbody id="roster-rows"></tbody></table></div></div><dialog id="roster-editor"></dialog>`;
 if(!can('team'))$('#team-form')?.remove();if(!can('player'))$('#player-form')?.closest('.card').remove();if(!can('bond-player'))$('#bond-form')?.closest('.card').remove();
 const rosterGrid=$('#content > .grid');if(rosterGrid?.children.length===1)rosterGrid.classList.add('single-column');
 form('bond-form',f=>command('bond-player',Object.fromEntries(f)));form('team-form',f=>command('team',{name:f.get('name')}));form('player-form',f=>command('player',Object.fromEntries(f)));
 document.querySelectorAll('[data-edit-team]').forEach(b=>b.onclick=()=>editRoster('team',b.dataset.editTeam));
 $('#roster-search').oninput=rosterRows;$('#roster-status').onchange=rosterRows;if($('#roster-team'))$('#roster-team').onchange=rosterRows;rosterRows();
}
function rosterRows(){
 const search=$('#roster-search').value.trim().toLocaleLowerCase(),status=$('#roster-status').value,tid=$('#roster-team')?.value??'all';
 const rows=event.document.players.filter(p=>(p.name+' '+p.number+' '+team(p.teamId)).toLocaleLowerCase().includes(search)&&(status==='all'||p.active===(status==='active'))&&(tid==='all'||(p.teamId||'')===tid||p.bond&&Object.values(p.bondStages||{}).includes(tid)));
 $('#roster-count').textContent=`共 ${rows.length} 名选手`;
 const singleTeam=event.kind==='team' && event.document.teams.some(t=>t.id===tid);
 const table=$('#roster-rows').closest('table');
 table.tHead.rows[0].cells[2].hidden=singleTeam;
 $('#roster-rows').innerHTML=rows.map(p=>`<tr><td>${esc(p.number)}</td><td><span class="roster-identity">${rosterPicture(p)}<span>${esc(p.name)} ${p.bond?'<span class="tag">羁绊</span>':''} ${event.document.teams.some(t=>t.coach?.playerId===p.id)?'<span class="tag">教练</span>':''}</span></span></td>${singleTeam?'':`<td>${p.bond?Object.entries(p.bondStages||{}).map(([sid,tid])=>esc(event.document.stages.find(s=>s.id===sid)?.name)+'：'+esc(team(tid))).join('<br>'):event.kind==='team'?esc(team(p.teamId)):'个人赛'}</td>`}<td>${p.active?'参赛中':'已停用'}</td><td><button class="secondary" data-edit-player="${p.id}">管理</button>${workspaceMore(`<button class="danger" data-delete-kind="player" data-delete-id="${esc(p.id)}">删除</button>`)}</td></tr>`).join('')||`<tr><td colspan="${singleTeam?4:5}">没有符合条件的选手</td></tr>`;
 document.querySelectorAll('[data-edit-player]').forEach(b=>{b.disabled=!can('player-update');b.onclick=()=>editRoster('player',b.dataset.editPlayer)});
 document.querySelectorAll('#roster-rows tr').forEach(row=>{const button=row.querySelector('[data-edit-player]');if(!button||button.disabled)return;row.classList.add('workspace-player-row');row.onclick=e=>{if(!e.target.closest('button,a,details,input,select'))button.click()}});
 bindRosterDeletes();
}
function bindRosterDeletes(historical=false){
 document.querySelectorAll('[data-delete-id]').forEach(button=>{
  const kind=button.dataset.deleteKind,id=button.dataset.deleteId,action=historical?'history-roster-delete':kind+'-delete';
  button.disabled=!can(action);
  button.onclick=async()=>{
   const d=historical?(event.historyDisplay||event.document.historyCurrent||event.document.historySnapshot):event.document;
   const row=d[kind==='team'?'teams':'players'].find(x=>x.id===id);
   if(!(typeof confirmBusinessDelete==='function'?await confirmBusinessDelete('删除'+(kind==='team'?'队伍':'选手')+'？',row.name+'：已有比赛记录的名单不能删除。'):confirm('确认删除'+row.name+'？已有比赛记录的名单不能删除。')))return;
   button.disabled=true;
   try{await command(action,{kind,id});notice('已删除'+row.name)}catch(error){notice(error.message,true)}finally{button.disabled=!can(action)}
  };
 });
}
function editRoster(kind,id){
 const d=event.document,isTeam=kind==='team',row=(isTeam?d.teams:d.players).find(r=>r.id===id),pending=d.matches.filter(m=>m.state==='draft'&&m.seats.some(s=>s[isTeam?'teamId':'playerId']===id));
 const dialog=$('#roster-editor');dialog.classList.add('workspace-roster-drawer');dialog.innerHTML=`<form id="roster-edit-form"><h2>${isTeam?'编辑队伍':'编辑选手'}</h2><label>${isTeam?'队伍名称':'姓名 / 昵称'}<input name="name" value="${esc(row.name)}" required maxlength="120"></label>${isTeam?`<label>代表色<input name="color" type="color" value="${esc(row.color)}"></label>`:`<label>报名编号<input name="number" value="${esc(row.number)}" ${row.number?'required':''} maxlength="120"></label>${event.kind==='team'&&!row.bond?`<label>当前所属队伍<select name="teamId">${options([{id:'',name:'暂未分配'},...d.teams.filter(t=>t.active||t.id===row.teamId)],row.teamId||'')}</select></label>`:''}<label>公开简介<textarea name="bio" maxlength="500">${esc(row.bio||'')}</textarea></label>`}<label><input type="checkbox" name="active" ${row.active?'checked':''}>参赛中（取消勾选即停用）</label>${pending.length?`<details class="roster-impact"><summary>关联 ${pending.length} 场待赛对局 · 查看详情</summary><p>转队或停用前，请先调整名单或取消相关对局。</p>${pending.map(m=>`<p>${esc(m.date)} ${esc(m.time)} · ${esc(tableLabel(m.number))}桌</p>`).join('')}</details>`:''}<label>${isTeam?"队标":"头像"}（PNG/JPEG/WebP，最多5MB）<input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label>${row.imageUrl?`<img src="${esc(row.imageUrl)}" alt="当前图片" width="64" height="64" style="object-fit:contain">`:""}<label>备注（选填）<input name="reason" maxlength="120" placeholder="例如更正报名信息 / 转队登记"></label><div class="actions"><button>保存修改</button><button type="button" class="secondary" id="close-roster">取消</button></div><p id="roster-edit-error" role="alert"></p></form>${!isTeam&&(row.membershipHistory||[]).length?`<h3>转队记录</h3>${row.membershipHistory.map(h=>`<p>${esc(team(h.fromTeamId))} → ${esc(team(h.toTeamId))}<br><small>${esc(new Date(h.effectiveAt).toLocaleString())} · ${esc(h.reason)}</small></p>`).join('')}`:''}`;
 const editForm=dialog.querySelector('form'),title=editForm.querySelector('h2'),actions=editForm.querySelector('.actions'),error=editForm.querySelector('[role="alert"]');
 title.id='roster-drawer-title';dialog.setAttribute('aria-labelledby',title.id);
 const head=document.createElement('div');head.className='roster-drawer-head';head.append(title);
 const close=document.createElement('button');close.type='button';close.className='secondary';close.setAttribute('aria-label','关闭编辑');close.textContent='×';head.append(close);
 const body=document.createElement('div');body.className='roster-drawer-body';
 [...editForm.childNodes].filter(n=>n!==actions&&n!==error).forEach(n=>body.append(n));
 [...dialog.childNodes].filter(n=>n!==editForm).forEach(n=>body.append(n));
 const foot=document.createElement('div');foot.className='roster-drawer-footer';actions.querySelector('button:not([type])').type='submit';actions.prepend(actions.querySelector('#close-roster'));foot.append(error,actions);
 editForm.replaceChildren(head,body,foot);
 const imageInput=body.querySelector('[name=image]'),imageLabel=imageInput.closest('label'),imageBox=document.createElement('section');imageBox.className='editor-image-box';const existingImage=body.querySelector('img[alt="当前图片"]');imageLabel.before(imageBox);if(existingImage)imageBox.append(existingImage);else{const placeholder=document.createElement('span');placeholder.className='editor-image-placeholder';placeholder.textContent=isTeam?'队标':'头像';imageBox.append(placeholder)}imageBox.append(imageLabel);
 const group=document.createElement('h3');group.className='editor-section-title';group.textContent='基本资料';body.prepend(group);
 const status=body.querySelector('[name=active]').closest('label');status.classList.add('editor-status-row');
 const pendingBox=body.querySelector('.roster-impact');if(pendingBox){const list=document.createElement('div');list.className='editor-related-list';[...pendingBox.querySelectorAll('p')].slice(1).forEach(p=>list.append(p));pendingBox.append(list)}

 let changed=false,saving=false;editForm.addEventListener('input',()=>changed=true);editForm.addEventListener('change',()=>changed=true);
 const requestClose=()=>{if(saving)return;if(changed)inlineDiscard(foot,()=>dialog.close());else dialog.close()};
 close.onclick=requestClose;$('#close-roster').onclick=requestClose;dialog.oncancel=e=>{e.preventDefault();requestClose()};
 const impact=body.querySelector('.roster-impact');if(impact){const check=()=>{const risky=!editForm.elements.active.checked||(!isTeam&&editForm.elements.teamId&&editForm.elements.teamId.value!==(row.teamId||''));impact.classList.toggle('is-warning',Boolean(risky));if(risky)impact.open=true};editForm.addEventListener('change',check)}
 dialog.showModal();
 $('#roster-edit-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),button=e.currentTarget.querySelector('button[type=submit]');saving=true;button.disabled=true;try{const file=f.get('image');f.delete('image');await command(kind+'-update',{...Object.fromEntries(f),id,active:f.has('active')});if(file?.size){const body=new FormData();body.set('image',file);body.set('kind',kind);body.set('entityId',id);body.set('revision',event.revision);const csrf=document.cookie.split('; ').find(x=>x.startsWith((window.HQL_BRAND?.csrfCookie||'csrftoken')+'='))?.split('=')[1];const response=await fetch('/api/events/'+event.id+'/image/',{method:'POST',headers:{'X-CSRFToken':csrf},body});const result=await response.json();if(!response.ok)throw Error(result.error||'图片上传失败');await load(event.id);notice('名单与图片已保存')}}catch(e){notice(e.message,true);if($('#roster-edit-error'))$('#roster-edit-error').textContent=e.message}finally{saving=false;button.disabled=false}};
}
