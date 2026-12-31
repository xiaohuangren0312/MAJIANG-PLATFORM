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
function openResources(id){workspaceUI.returnContext={eventId:event.id,page,opened,scroll:window.scrollY};resourceMatchId=id;resourceUI.date=event.document.matches.find(m=>m.id===id)?.date||'';resourceUI.closed=false;page='resources';opened=null;render()}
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
function overviewEditPanel(panel,title){
 if(!panel)return;
 const parent=panel.parentNode,next=panel.nextSibling,wasOpen=panel.open;
 const dialog=document.createElement('dialog');dialog.className='overview-venue-dialog overview-edit-dialog';dialog.setAttribute('aria-label',title);
 dialog.innerHTML='<div class="overview-hub-title"><h2>'+esc(title)+'</h2><button type="button" class="secondary">关闭</button></div>';
 panel.hidden=false;panel.open=true;dialog.append(panel);document.body.append(dialog);
 const closeSettings=async()=>{if(await settingsCanLeave(dialog))dialog.close()};dialog.querySelector('button').onclick=closeSettings;dialog.addEventListener('cancel',e=>{e.preventDefault();closeSettings()});settingsTrack();dialog.onclose=()=>{parent.insertBefore(panel,next);panel.open=wasOpen;panel.hidden=true;dialog.remove()};dialog.showModal();
}
