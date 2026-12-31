(() => {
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

Object.assign(window, { workspaceSaveScore, workspaceScore });
})();
