(()=>{
const {one:$,esc}=window.HqlUI;
let current=null,busy=false,editor=null,edited=false;
function notice(text,error=false){const host=editor?.querySelector('.page-error-banner')||$('#page-error');showPageError(host,error?text:'');if(error){host.scrollIntoView({block:'nearest'});return}if(editor){const status=editor.querySelector('[data-editor-status]');status.textContent=text;status.classList.toggle('error',error)}$('#message').textContent=text;$('#message').classList.toggle('error',error)}
addEventListener('beforeunload',e=>{if(edited||busy){e.preventDefault();e.returnValue=''}});
function closeEditor(force=false){if(!editor)return true;if(!force&&busy)return false;if(!force&&edited){if(!editor.querySelector('.profile-discard')){const note=document.createElement('div');note.className='profile-discard';note.innerHTML='<p>修改尚未保存，是否放弃？</p><button type="button">继续编辑</button> <button type="button" class="danger">放弃修改</button>';note.children[1].onclick=()=>note.remove();note.children[2].onclick=()=>{edited=false;closeEditor()};editor.append(note)}return false;}const panel=editor,card=panel._card;if(!force)panel.querySelectorAll('form').forEach(f=>f.reset());panel.close();card.append(panel.querySelector('.profile-fields'));card.querySelector('.profile-fields').hidden=true;panel.remove();editor=null;edited=false;card.querySelector('[data-edit-profile]')?.focus();return true}
function openEditor(card){if(!closeEditor())return;editor=document.createElement('dialog');editor.className='profile-editor';editor._card=card;editor.setAttribute('aria-labelledby','profile-editor-title');editor.innerHTML='<div class="profile-editor-head"><div><small>资料编辑</small><h2 id="profile-editor-title">'+esc(card.querySelector('h2').textContent)+'</h2></div><button type="button" data-close aria-label="关闭资料编辑">×</button></div><div class="page-error-banner" id="editor-error" role="alert" hidden></div><p data-editor-status role="status">修改后保存即可更新公开资料</p>';const fields=card.querySelector('.profile-fields');fields.hidden=false;editor.append(fields);const upload=fields.querySelector('.profile-upload');if(upload&&!upload.querySelector('.editor-image-preview')){const preview=card.querySelector('.profile-image').cloneNode(true);preview.classList.add('editor-image-preview');upload.prepend(preview)}const footer=document.createElement('div');footer.className='profile-fixed-footer';const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消';cancel.onclick=()=>closeEditor();const original=fields.querySelector('[data-profile] button');original.hidden=true;const save=document.createElement('button');save.type='button';save.className='primary';save.textContent=original.textContent;save.onclick=()=>original.click();footer.append(cancel,save);editor.append(footer);document.body.append(editor);editor.querySelector('[data-close]').onclick=()=>closeEditor();editor.oncancel=e=>{e.preventDefault();closeEditor()};
 const values=()=>JSON.stringify(Array.from(new FormData(fields.querySelector('[data-profile]')).entries()));
 let baseline=values();
 editor.acceptText=()=>{baseline=values();for(const field of fields.querySelector('[data-profile]').elements){if(field.name)field.defaultValue=field.value}updateEdited()};
 function updateEdited(){
  edited=values()!==baseline||Boolean(fields.querySelector('input[type=file]')?.files.length);
  editor.querySelector('[data-editor-status]').textContent=edited?'有未保存的修改':'修改后保存即可更新公开资料';
  if(!edited)editor.querySelector('.profile-discard')?.remove();
 }
 editor.addEventListener('input',updateEdited);editor.addEventListener('change',updateEdited);
 editor.showModal()}
function render(){
 const group=(title,kind,rows)=>rows.length?`<h2 style="margin:24px 0 14px">${title}</h2><div class="profile-grid">${rows.map(r=>`<article class="card profile-summary"><div class="profile-heading">${r.imageUrl||kind!=='team'?`<img class="profile-image ${r.imageUrl?'custom-picture':''}" src="${esc(r.imageUrl||'/assets/player-default.png')}" alt="${esc(r.name)}">`:`<span class="profile-image roster-placeholder" style="display:grid;place-items:center;${kind==='team'?'background:'+esc(r.color)+';color:white':''}">${kind==='team'?esc(r.name.slice(0,2)):'头像'}</span>`}<h2>${esc(r.name)}${r.bond?' · 羁绊':''}</h2></div><p class="profile-bio">${esc(r.bio||"尚未填写简介")}</p><button type="button" data-edit-profile>编辑资料 <span aria-hidden="true">→</span></button><div class="profile-fields" hidden><form data-profile="${kind}" data-id="${esc(r.id)}">${kind==='team'?`<label>队伍名称<input name="name" value="${esc(r.name)}" maxlength="120" required></label><label>代表色<input name="color" type="color" value="${esc(r.color)}"></label>`:''}<label>${kind==='team'?'队伍简介':'选手简介'}<textarea name="bio" maxlength="500" rows="3">${esc(r.bio)}</textarea></label><button>${kind==='team'?'保存并更新公开资料':'保存资料'}</button></form><form class="profile-upload" data-image="${kind}" data-id="${esc(r.id)}"><label>${kind==='team'?'队标':'头像'} · PNG / JPEG / WebP，大图自动压缩<input name="image" type="file" accept="image/png,image/jpeg,image/webp" required></label><button>裁剪并上传${kind==='team'?'队标':'头像'}</button>${r.imageUrl?`<button type="button" data-recrop>调整${kind==='team'?'队标':'头像'}</button>`:''}</form></div></article>`).join('')}</div>`:'';$('#profile-content').innerHTML=group('队伍','team',current.teams)+group('选手','player',$('.coach-home')?[]:current.players)||'<p>暂无可编辑资料</p>';

 const team=current.teams[0];
 if(team){const teamCard=$('[data-profile="team"]')?.closest('article');if(teamCard){teamCard.hidden=true;$('#edit-team').onclick=()=>openEditor(teamCard)}}
 $('#edit-team').hidden=!team;
 $('#member-count').textContent=String(current.players.length).padStart(2,'0');
 document.querySelectorAll('#profile-content>h2').forEach(n=>n.hidden=true);
 document.querySelectorAll('.profile-summary').forEach(card=>{const b=card.querySelector('[data-edit-profile]');b.setAttribute('aria-label','编辑'+card.querySelector('h2').textContent+'资料');b.innerHTML='✎';const bio=card.querySelector('.profile-bio');if(bio.textContent==='尚未填写简介')bio.hidden=true});

 async function save(f,reuse=false){
  if(busy)return;if(f.dataset.image){const form=editor?.querySelector('[data-profile]');if(form&&[...form.elements].some(el=>el.name&&el.value!==el.defaultValue)){notice('请先保存资料，再调整图片。',true);return}}busy=true;const id=current.id,revision=current.revision,position=scrollY;
  $('#profile-event').disabled=true;document.querySelectorAll('#profile-content button,.profile-editor button').forEach(b=>b.disabled=true);
  try{
   const data=new FormData(f);if(editor)editor.querySelector('.profile-fields').inert=true;
   if(f.dataset.image){
    {
     const {prepareImage,editLogo}=window.CoachImageEditor;
     const row=current[f.dataset.image==='team'?'teams':'players'].find(r=>r.id===f.dataset.id),file=reuse?null:await prepareImage(data.get('image'));
     const crop=await editLogo(file||row.imageSourceUrl||row.imageUrl,reuse?row.imageCrop:null,f.dataset.image,editor);
     if(!crop)return;
     if(reuse){data.delete('image');data.set('reuseSource','1')}else data.set('image',file);
     data.set('crop',JSON.stringify(crop));
    }
    notice('正在保存图片…');data.set('kind',f.dataset.image);data.set('entityId',f.dataset.id);data.set('revision',revision);
    await window.CoachTeam.request('/api/events/'+id+'/image/',data);
   }else{
    const result=await window.CoachTeam.request('/api/coach/profile/'+id+'/',{...Object.fromEntries(data),revision,kind:f.dataset.profile,entityId:f.dataset.id});
    if(editor?.querySelector('input[type=file]')?.files.length){
     current.revision=result.revision;
     const row=current[f.dataset.profile==='team'?'teams':'players'].find(r=>r.id===f.dataset.id);
     for(const key of ['name','bio','color'])if(data.has(key)){row[key]=String(data.get(key)).trim();f.elements[key].value=row[key]}
     editor.acceptText();
     window.CoachTeam.display(current);const fresh=Array.from(document.querySelectorAll('#profile-content [data-profile]')).find(el=>el.dataset.id===row.id&&el.dataset.profile===f.dataset.profile);
     editor._card=fresh.closest('.profile-summary');fresh.closest('.profile-fields').remove();
     notice('资料已保存，图片待裁剪');return
    }
   }
   closeEditor(true);await window.CoachTeam.load();scrollTo(0,position);notice('已保存');
  }catch(error){notice(error.message,true)}finally{if(editor)editor.querySelector('.profile-fields').inert=false;busy=false;$('#profile-event').disabled=false;document.querySelectorAll('#profile-content button,.profile-editor button').forEach(b=>b.disabled=false)}
 }
 document.querySelectorAll('[data-edit-profile]').forEach(b=>b.onclick=()=>openEditor(b.closest('article')));
 document.querySelectorAll('[data-profile],[data-image]').forEach(f=>{f.onsubmit=e=>{e.preventDefault();save(f)};const b=f.querySelector('[data-recrop]');if(b)b.onclick=()=>save(f,true)});

}
window.addEventListener('coach-profile-ready',({detail})=>{
 current=detail;
 render();
});
})();
