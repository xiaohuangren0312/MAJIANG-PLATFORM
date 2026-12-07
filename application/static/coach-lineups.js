(()=>{
 const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let event=null,generation=0,dirty=false,saving=false,activeDay="",activeEvent="";
 const leave=()=>!saving&&(!dirty||confirm("有未保存的名单修改，放弃修改并继续？"));
 window.coachLineupCanLeave=leave;
 addEventListener("beforeunload",e=>{if(dirty||saving){e.preventDefault();e.returnValue=""}});
 document.addEventListener("click",e=>{if(e.target.closest("a[href]")){if(!leave())e.preventDefault();else dirty=false}});
 const csrf=()=>document.cookie.split('; ').find(x=>x.startsWith((window.HQL_BRAND?.csrfCookie||'csrftoken')+'='))?.split('=')[1]||'';
 function notice(text,error=false){const status=$('#lineup-save-status');if(status&&!error){status.textContent=text;status.classList.toggle('error',error)}const message=$('#lineup-message')||$('#message');message.textContent=text;message.classList.toggle('error',error);message.setAttribute('role',error?'alert':'status')}
 async function api(url,body){const r=await fetch(url,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json','X-CSRFToken':csrf()},body:JSON.stringify(body)}:{})});let d;try{d=await r.json()}catch(_){throw Error('请求失败，请刷新后重试')}if(!r.ok)throw Error(d.error||'无法读取名单');return d}
 const local=v=>{const date=new Date(v);return new Date(date.getTime()+8*3600000).toISOString().slice(0,16)};
 async function load(){const seq=++generation,id=$('#lineup-event').value;event=null;$('#lineup-content').textContent='正在加载…';if(!id){$('#lineup-content').textContent='暂无可安排的赛事，请先由赛事管理员绑定教练队伍。';return}try{const value=await api('/api/coach/lineups/'+id+'/');if(seq!==generation)return;event=value;const previous=$('#lineup-day').value,days=[...new Set(event.rows.map(r=>r.date))];$('#lineup-day').innerHTML=days.map(day=>`<option>${esc(day)}</option>`).join('');const requested=new URLSearchParams(location.search).get('date');const target=activeEvent===id&&days.includes(previous)?previous:days.includes(requested)?requested:event.nextMatchDay?.date;if(target&&days.includes(target))$('#lineup-day').value=target;render()}catch(e){notice(e.message,true);$('#lineup-content').textContent='无法加载名单'}}
 function reminder(){
 let box=$('#next-lineup-reminder');if(!box){box=document.createElement('section');box.id='next-lineup-reminder';box.setAttribute('aria-live','polite');const columns=$('.coach-columns');if(columns)columns.before(box);else $('#lineup-content').before(box)}
 const next=event.nextMatchDay;box.classList.toggle('is-current-day',!!next&&$('#lineup-day').value===next.date);box.innerHTML=next?`<div><small>下一出战日 · 北京时间</small><strong>${esc(next.date)} <span>${esc(next.time)} 首场 · ${next.matches} 场对局</span></strong><p>${next.pending?`还有 ${next.pending} 份出战名单待安排`:'出战名单已安排或已锁定，请留意开赛时间'}</p></div><button type="button" id="go-next-lineup">${next.pending?'去安排出战':'查看出战安排'}</button>`:'<div><small>出战提醒</small><strong>暂无后续出战赛程</strong></div>';
 if(next)$('#go-next-lineup').onclick=()=>{if(!leave())return;if($('.coach-columns')){dirty=false;location.href='/coach/lineups/?'+new URLSearchParams({event:event.id,date:next.date});return}$('#lineup-day').value=next.date;render();$('#lineup-content').scrollIntoView({behavior:'instant',block:'start'})};
 const label=$('#lineup-day').closest('label');if(label&&!label.closest('details')){const details=document.createElement('details');details.className='other-matchdays';details.innerHTML='<summary>查看其他比赛日</summary>';label.before(details);details.append(label)}
 if(label)label.closest('details').hidden=!event.rows.length;
 if(label && document.body.classList.contains('lineup-page') && !label.parentElement.querySelector('.mobile-reload')){
  const reload=document.createElement('button');reload.type='button';reload.className='mobile-six mobile-reload';reload.textContent='刷新名单';reload.onclick=()=>{if(leave())load()};label.parentElement.append(reload);
 }

 }
 function render(){if(!event)return;dirty=false;activeDay=$("#lineup-day").value;activeEvent=event.id;window.coachLineupSnapshot=event;window.dispatchEvent(new CustomEvent('coach-lineups-ready',{detail:event}));window.dispatchEvent(new CustomEvent('coach-event-selected',{detail:event.id}));reminder();const posterLink=$('#lineup-poster-link');if(posterLink)posterLink.href='/manage/posters/?'+new URLSearchParams({type:'lineup',event:event.id,date:$('#lineup-day').value});document.body.classList.toggle('coach-has-lineups',event.rows.length>0);const rows=event.rows.filter(r=>r.date===$('#lineup-day').value);$('#lineup-content').innerHTML=rows.length?`<form id="lineup-form"><div class="form-actions lineup-savebar"><span id="lineup-save-status" role="status">修改后请保存名单</span><button type="button" class="secondary" id="reload">刷新</button><button type="submit" class="primary" ${rows.every(r=>r.locked)?'disabled':''}>保存出战安排</button></div>${rows.map((r,i)=>`<section class="card" data-row="${i}"><div class="lineup-team-head"><h2>${esc(r.teamName)}</h2><span class="tag">${r.locked?'已锁定':r.published?'已公开':r.scheduled?'已预约':'未安排'}</span></div><div class="lineup-team-body"><div class="grid"><label>出战选手<select name="player-${i}" ${r.locked?'disabled':''}><option value="">选择选手</option>${r.players.map(p=>`<option value="${esc(p.id)}" ${p.id===r.playerId?'selected':''}>${esc(p.name)}${p.bond?' · 羁绊':''}</option>`).join('')}</select></label></div><div class="lineup-publication"><details class="lineup-publish-settings"><summary><span class="lineup-clock"><span>公布时间</span><b data-publish-summary="${i}">待定</b></span><span class="lineup-adjust">调整</span></summary><div class="lineup-publish-fields"><label>发布方式<select name="mode-${i}" ${r.locked||r.published?'disabled':''}><option value="default" ${r.mode==='default'?'selected':''}>赛事默认（首场前 ${event.lineupLeadMinutes} 分钟）</option><option value="custom" ${r.mode==='custom'?'selected':''}>指定时间</option></select></label><label>发布时间（北京时间）<input type="datetime-local" name="time-${i}" value="${local(r.publishAt)}" ${r.locked||r.published||r.mode==='default'?'disabled':''}></label></div></details><div class="lineup-clock"><span>截止时间</span><b data-timing="${i}"></b></div>${r.scheduled&&!r.published&&!r.locked?`<button class="danger" type="button" data-withdraw="${i}">撤回名单</button>`:''}</div></div></section>`).join('')}</form>`:'<div class="card">暂无待安排的比赛日。</div>';
 if(!rows.length)return;
 // A half-game has its own four seats even when the table is reused later that day.
 const byMatch=new Map();
 rows.forEach((row,index)=>{
  let group=byMatch.get(row.matchId);
  if(!group){
   group=document.createElement('section');
   group.className='lineup-table-group';
   const heading=document.createElement('h2');
   heading.textContent=row.time+' · '+row.tableName;
   const count=document.createElement('small');count.textContent='已安排 '+row.arrangedCount+'/4 人';heading.append(count);
   group.append(heading);
   $('#lineup-form').append(group);
   byMatch.set(row.matchId,group);
  }
  const card=$('[data-row="'+index+'"]');
  const withdraw=card.querySelector('[data-withdraw]');
  if(withdraw && document.body.classList.contains('lineup-page')){
   const menu=document.createElement('details');menu.className='mobile-six lineup-row-menu';
   const trigger=document.createElement('summary');trigger.textContent='⋯';trigger.setAttribute('aria-label',row.teamName+'名单操作');
   menu.append(trigger,withdraw.cloneNode(true));card.querySelector('.lineup-team-head').append(menu);
  }
  group.append(card);
 });
 const updateTiming=()=>rows.forEach((r,i)=>{
  const field=name=>$('[name="'+name+'-'+i+'"]');
  const chosen=field('player').value, stamp=field('time').value;
  const at=Date.parse(stamp+'+08:00'), now=Date.now();
  const saved=r.scheduled && chosen===r.playerId && field('mode').value===r.mode && stamp===local(r.publishAt);
  const published=r.published || (r.scheduled && Date.parse(r.publishAt)<=now);
  const time=stamp.startsWith(r.date+'T')?stamp.slice(11):stamp.replace('T',' ');
  let status;
  if(published && chosen===r.playerId)status='已公开';
  else if(!chosen)status='待选择选手';
  else if(!Number.isFinite(at))status='请设置发布时间';
  else if(at>Date.parse(r.date+'T'+r.time+'+08:00'))status='发布时间不能晚于开赛';
  else if(published || at<=now)status='保存后立即公开';
  else status=saved?time:'预计 '+time;
  $('[data-publish-summary="'+i+'"]').textContent=status;
  $('[data-timing="'+i+'"]').textContent=r.time;
 });
 updateTiming();$('#lineup-form').addEventListener('change',updateTiming);$('#lineup-form').addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true},true);

 const form=$('#lineup-form'), submit=form.querySelector('[type="submit"]');
 const readRow=(r,i)=>({matchId:r.matchId,teamId:r.teamId,playerId:form.elements['player-'+i].value,mode:form.elements['mode-'+i].value,publishAt:form.elements['time-'+i].value});
 const initial=rows.map(readRow);
 function changedRows(){
  return rows.map(readRow).filter((row,i)=>!rows[i].locked&&(row.playerId!==initial[i].playerId||row.mode!==initial[i].mode||(row.mode==='custom'&&row.publishAt!==initial[i].publishAt)));
 }
 function clearRowError(){
  const field=form.querySelector('[aria-invalid="true"][aria-describedby]');
  if(field){field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby');notice('')}

 }
 function updateSave(){
  clearRowError();
  const count=new Set(changedRows().map(row=>row.matchId)).size;
  dirty=count>0;form.classList.toggle("lineup-dirty",dirty);submit.disabled=!dirty||saving;
  submit.textContent=count?'保存 '+count+' 场更改':'保存出战安排';
  $('#lineup-save-status').textContent=count?'有未保存的修改':'无待保存更改';
  $('#lineup-save-status').classList.remove('error');
 }
 form.addEventListener('input',updateSave);form.addEventListener('change',updateSave);updateSave();
 rows.forEach((r,i)=>{$(`[name="mode-${i}"]`).onchange=e=>{$(`[name="time-${i}"]`).disabled=e.target.value==='default';if(e.target.value==='default')$(`[name="time-${i}"]`).value=local(r.defaultPublishAt||r.publishAt)}});
 $('#reload').onclick=()=>{if(leave())load()};
 const save=async changes=>{if(saving)return;if(!changes.length){notice('请选择出战选手',true);return}const id=event.id,revision=event.revision;saving=true;$('#lineup-event').disabled=true;$('#lineup-day').disabled=true;notice('正在保存…');document.querySelectorAll('#lineup-form button').forEach(b=>b.disabled=true);try{const value=await api('/api/coach/lineups/'+id+'/',{revision,rows:changes});if($('#lineup-event').value!==id)return;event=value;render();const selected=value.rows.filter(r=>changes.some(c=>c.matchId===r.matchId&&c.teamId===r.teamId&&!c.withdraw));const published=selected.filter(r=>r.published).length,pending=selected.filter(r=>!r.published&&r.scheduled).length;notice(changes.every(c=>c.withdraw)?'名单已撤回。':['名单已保存',published?published+' 场已公开':'',pending?pending+' 场待定时公开':''].filter(Boolean).join('，')+'。')}catch(e){notice(e.message,true);document.querySelectorAll('#lineup-form button').forEach(b=>b.disabled=false);submit.disabled=!dirty}finally{saving=false;$('#lineup-event').disabled=false;$('#lineup-day').disabled=false}};
 form.onsubmit=e=>{e.preventDefault();const changes=changedRows();if(!changes.length)return;
  const invalid=changes.find(row=>!row.playerId);
  if(invalid){
   const i=rows.findIndex(r=>r.matchId===invalid.matchId&&r.teamId===invalid.teamId),r=rows[i],field=form.elements['player-'+i];
   clearRowError();const message=$('#lineup-message')||$('#message');
   notice([r.time,r.tableName||String.fromCharCode(64+r.number)+'桌',r.teamName].join(' · ')+'：'+(initial[i].playerId?(r.published?'请选择出战选手，已公开的名单不能撤回。':'清空已保存的选手请使用「撤回名单」。'):'请选择出战选手。'),true);
   field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby',message.id);
   field.focus({preventScroll:true});message.scrollIntoView({block:'center'});return

  }
  save(changes);
 };
 document.querySelectorAll('[data-withdraw]').forEach(b=>b.onclick=()=>{if(!leave())return;const r=rows[Number(b.dataset.withdraw)];save([{matchId:r.matchId,teamId:r.teamId,withdraw:true}])});
 }
 $('#lineup-event').onchange=()=>{if(!leave()){$('#lineup-event').value=activeEvent;return}notice('');$('#lineup-day').innerHTML='';load()};$('#lineup-day').onchange=()=>{if(!leave()){$('#lineup-day').value=activeDay;return}render()};
 window.addEventListener('coach-event-change',()=>{const sel=$('#lineup-event');if([...sel.options].some(o=>o.value===window.currentCoachEvent)&&sel.value!==window.currentCoachEvent){sel.value=window.currentCoachEvent;$('#lineup-day').innerHTML='';load()}});
 api('/api/coach/lineups/').then(d=>{$('#lineup-event').innerHTML=d.events.map(e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');const chosen=window.currentCoachEvent||new URLSearchParams(location.search).get('event');if(d.events.some(e=>e.id===chosen))$('#lineup-event').value=chosen;load()}).catch(e=>notice(e.message,true));
})();
