(() => {
function workspaceStandings(stageId){
 const d=event.document,key=event.kind==='team'?'teamId':'playerId',points=event.kind==='team'?'teamPoints':'points',incoming=d.settlements.find(s=>s.target===stageId),eligible=(event.kind==='team'?d.teams:d.players).filter(item=>d.stages[0]?.id===stageId||incoming&&Object.hasOwn(incoming.rows,item.id));
 const rows=eligible.map(item=>{const seats=d.matches.filter(m=>m.stageId===stageId&&m.state==='published').flatMap(m=>m.seats.filter(s=>s[key]===item.id));return {id:item.id,name:item.name,games:seats.length,total:seats.reduce((sum,s)=>sum+(Number(s[points])||0),0)+(Number(incoming?.rows[item.id])||0)}}).sort((a,b)=>b.total-a.total);
 rows.forEach((r,i)=>r.rank=i&&rows[i-1].total===r.total?rows[i-1].rank:i+1);return rows;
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

Object.assign(window, { settle });
})();
