(() => {
 const root=document.querySelector('.highlight-manager'), form=document.querySelector('#highlight-form');
 const status=document.querySelector('#highlight-status'), list=document.querySelector('#highlight-items');
 const file=form.elements.file, title=form.elements.title, description=form.elements.description;
 const preview=document.querySelector('#highlight-upload-preview'), cancel=document.querySelector('#highlight-cancel');
 const progress=document.querySelector('#highlight-progress'), save=document.querySelector('#highlight-save');
 const endpoint='/api/events/'+root.dataset.event+'/highlights/';
 let revision, items=[], editable=false, editing=null, busy=false, previewUrl=null;
 let originalTitle='',originalDescription='';
 const discard=document.querySelector('#highlight-discard');
 const dirty=()=>title.value!==originalTitle||description.value!==originalDescription||Boolean(file.files.length);
 function guard(action){
  if(!dirty()){action();return}
  discard.returnValue='';
  discard.onclose=()=>{if(discard.returnValue==='discard')action()};
  discard.showModal();
 }
 window.addEventListener('beforeunload',e=>{if(dirty()||busy){e.preventDefault();e.returnValue=''}});
 function message(text,error=false){status.textContent=text;status.classList.toggle('is-error',error)}
 function element(tag,text,cls){const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el}
 function lock(value){
  busy=value;
  form.querySelectorAll('input,textarea,button').forEach(el=>el.disabled=value||!editable);
  file.disabled=value||!editable||Boolean(editing);
  list.querySelectorAll('button').forEach(el=>el.disabled=value);
 }
 function reset(){
  editing=null;originalTitle=originalDescription='';document.querySelector("#highlight-file-fields").hidden=false;form.reset();file.required=true;cancel.hidden=true;
  document.querySelector('#highlight-form-title').textContent='上传名场面';save.textContent='上传并保存';
  if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;preview.replaceChildren();preview.hidden=true;lock(false);
 }
 function showPreview(url,kind){
  preview.replaceChildren();preview.hidden=false;
  const media=element(kind==='video'?'video':'img');
  media.src=url;if(kind==='video'){media.controls=true;media.preload='metadata'}else media.alt='名场面预览';
  preview.append(media);
 }
 file.onchange=()=>{
  if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;
  const value=file.files[0];preview.replaceChildren();preview.hidden=!value;
  if(!value)return;
  const video=/\.(mp4|webm)$/i.test(value.name),limit=(video?100:15)*1024*1024;
  if(value.size>limit){message(video?'视频最多100MB':'图片最多15MB',true);file.value='';preview.hidden=true;return}
  previewUrl=URL.createObjectURL(value);showPreview(previewUrl,video?'video':'image');
 };
 function draw(){
  list.replaceChildren();document.querySelector('#highlight-count').textContent=items.length+' 条';
  if(!items.length){list.append(element('p','暂无名场面'));return}
  for(const item of items){
   const card=element('article',null,'highlight-management-card');
   const media=element(item.kind==='video'?'video':'img');media.src=item.url;
   if(item.kind==='video'){media.poster=item.poster;media.controls=true;media.preload='none'}else{media.alt=item.title;media.loading='lazy'}
   const copy=element('div');copy.append(element('h3',item.title));
   if(item.description)copy.append(element('p',item.description,'highlight-description'));
   if(editable){
    const actions=element('div',null,'highlight-actions'),edit=element('button','编辑','secondary'),remove=element('button','删除','secondary');
    edit.type=remove.type='button';
    edit.onclick=()=>guard(()=>{reset();editing=item.id;document.querySelector("#highlight-file-fields").hidden=true;file.required=false;file.disabled=true;title.value=originalTitle=item.title;description.value=originalDescription=item.description||'';showPreview(item.url,item.kind);cancel.hidden=false;save.textContent='保存修改';document.querySelector('#highlight-form-title').textContent='编辑名场面';form.scrollIntoView({block:'start',behavior:'smooth'});title.focus()});
    remove.onclick=async()=>{
     if(!confirm('删除「'+item.title+'」？删除后将从本赛事名场面中移除。'))return;
     const data=new FormData();data.set('action','delete');data.set('itemId',item.id);
     guard(()=>submit(data,'已删除'));
    };
    actions.append(edit,remove);copy.append(actions);
   }
   card.append(media,copy);list.append(card);
  }
 }
 async function load(){
  const response=await fetch(endpoint);const data=await response.json();
  if(!response.ok)throw Error(data.error||'加载失败，请刷新重试');
  revision=data.revision;items=data.items;editable=data.editable;draw();lock(false);
 }
 function send(data){
  return new Promise((resolve,reject)=>{
   const xhr=new XMLHttpRequest();xhr.open('POST',endpoint);
   xhr.setRequestHeader('X-CSRFToken',form.elements.csrfmiddlewaretoken.value);
   xhr.upload.onprogress=e=>{if(e.lengthComputable){progress.hidden=false;progress.value=e.loaded/e.total*100;message(e.loaded===e.total?'正在处理文件…':'正在上传 '+Math.round(progress.value)+'%')}};
   xhr.onerror=()=>reject(Error('网络中断，请刷新核对上传结果后重试'));
   xhr.onload=()=>{
    let result;try{result=JSON.parse(xhr.responseText)}catch{reject(Error(xhr.status===413?'文件超过服务器上传限制':'保存失败，请刷新核对结果后重试'));return}
    if(xhr.status<200||xhr.status>=300){const error=Error(result.error||'保存失败，请刷新后重试');error.conflict=xhr.status===409;reject(error);return}
    resolve(result);
   };
   xhr.send(data);
  });
 }
 async function submit(data,success){
  if(busy)return;data.set('revision',revision);lock(true);message('正在保存…');
  try{const result=await send(data);revision=result.revision;items=result.items;reset();draw();message(success)}
  catch(error){if(error.conflict){await load().catch(()=>{});message('赛事已更新，列表已刷新。请核对内容后重新保存。',true)}else message(error.message,true)}
  finally{progress.hidden=true;lock(false)}
 }
 form.onsubmit=e=>{e.preventDefault();const data=new FormData(form);data.set('action',editing?'update':'create');if(editing)data.set('itemId',editing);submit(data,editing?'已保存修改':'已上传，首页将展示这条名场面')};
 cancel.onclick=()=>guard(reset);
 load().then(()=>message(editable?'':'赛事已归档，请先在赛事管理中开启归档修订。')).catch(e=>message(e.message,true));
 window.addEventListener('pagehide',()=>{if(previewUrl)URL.revokeObjectURL(previewUrl)});
})();
