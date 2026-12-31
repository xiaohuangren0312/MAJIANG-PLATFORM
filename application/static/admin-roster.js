(() => {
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

Object.assign(window, { roster });
})();
