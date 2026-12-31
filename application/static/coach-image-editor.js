(()=>{
async function prepareImage(file){
 if(!(file instanceof File)||!file.size)throw Error('请先选择图片');
 if(file.size>30*1024*1024)throw Error('原图超过30MB，请选择较小的图片');
 const url=URL.createObjectURL(file);
 try{
  const image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('图片无法读取，请选择JPEG、PNG或WebP格式'));im.src=url});
  const scale=Math.min(1,1024/Math.max(image.naturalWidth,image.naturalHeight));
  if(!image.naturalWidth||!image.naturalHeight)throw Error('图片尺寸无效，请换一张图片');
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('浏览器无法处理图片，请换一张较小的图片');
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const type=['image/png','image/webp'].includes(file.type)?'image/png':'image/jpeg';
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,type,.88));
  if(!blob||blob.size>5*1024*1024)throw Error('压缩后图片仍超过5MB，请选择较小的图片');
  return new File([blob],type==='image/png'?'upload.png':'upload.jpg',{type});
 }finally{URL.revokeObjectURL(url)}
}

async function editLogo(source,saved,kind='team',editor=null){
 const caption=kind==='team'?'队标':'头像';
 const local=source instanceof Blob,url=local?URL.createObjectURL(source):source;
 try{
  const image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('无法读取队标原图，请重新上传'));im.src=url});
  const base=Math.min(image.naturalWidth,image.naturalHeight);let zoom=saved?base/saved.size:1,x=saved?.x??(image.naturalWidth-base)/2,y=saved?.y??(image.naturalHeight-base)/2,shape=saved?.shape||(kind==='team'?'rounded':'circle');
  const dialog=document.createElement('dialog');dialog.className='logo-editor';dialog.setAttribute('aria-labelledby','logo-editor-title');
  dialog.innerHTML='<div class="logo-editor-heading"><h2 id="logo-editor-title">调整队标</h2><button type="button" data-cancel aria-label="关闭裁剪">×</button></div><p>拖动定位 · 双指缩放</p><div class="logo-preview-stage"><canvas width="512" height="512" tabindex="0" aria-label="队标裁剪预览，可用方向键移动图片"></canvas></div><div class="logo-zoom-heading"><span>缩放 <output aria-live="polite"></output></span><button type="button" data-reset>居中重置</button></div><div class="logo-zoom"><button type="button" data-zoom-out aria-label="缩小队标">−</button><input type="range" min="0.25" max="5" step="0.01" aria-label="队标缩放"><button type="button" data-zoom-in aria-label="放大队标">＋</button></div><fieldset><legend>显示形状</legend><label><input type="radio" name="logo-shape" value="square"><span class="logo-shape-icon square" aria-hidden="true"></span><span>方形</span></label><label><input type="radio" name="logo-shape" value="rounded"><span class="logo-shape-icon rounded" aria-hidden="true"></span><span>圆角</span></label><label><input type="radio" name="logo-shape" value="circle"><span class="logo-shape-icon circle" aria-hidden="true"></span><span>圆形</span></label></fieldset><div class="logo-editor-footer"><p>保存后更新公开队标</p><div class="logo-editor-actions"><button type="button" data-cancel>取消</button><button type="button" class="primary" data-save>确认保存</button></div></div>';
  dialog.innerHTML=dialog.innerHTML.replaceAll('队标',caption);
  document.body.append(dialog);const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d'),slider=dialog.querySelector('[type=range]');
  slider.value=zoom;dialog.querySelector('[value="'+shape+'"]').checked=true;
  function draw(){const size=base/zoom;x=Math.max(-size,Math.min(image.naturalWidth,x));y=Math.max(-size,Math.min(image.naturalHeight,y));canvas.style.borderRadius=shape==='circle'?'50%':shape==='rounded'?'15.625%':'0';dialog.querySelector('output').textContent=Math.round(zoom*100)+'%';ctx.clearRect(0,0,512,512);ctx.save();ctx.beginPath();if(shape==='circle')ctx.arc(256,256,256,0,Math.PI*2);else if(shape==='rounded')ctx.roundRect(0,0,512,512,80);else ctx.rect(0,0,512,512);ctx.clip();ctx.drawImage(image,x,y,size,size,0,0,512,512);ctx.restore()}
  function setZoom(value){const old=base/zoom;zoom=Math.max(.25,Math.min(5,value));slider.value=zoom;x+=(old-base/zoom)/2;y+=(old-base/zoom)/2;draw()}
  slider.oninput=()=>setZoom(Number(slider.value));dialog.querySelector('[data-zoom-out]').onclick=()=>setZoom(zoom/1.2);dialog.querySelector('[data-zoom-in]').onclick=()=>setZoom(zoom*1.2);
  dialog.querySelectorAll('[name=logo-shape]').forEach(r=>r.onchange=()=>{shape=r.value;draw()});
  const pointers=new Map();let gesture=null;
  function measure(){const pts=[...pointers.values()];return pts.length>1?{x:(pts[0].x+pts[1].x)/2,y:(pts[0].y+pts[1].y)/2,d:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)}:{...pts[0],d:0}}
  canvas.onpointerdown=e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);gesture=measure()};
  canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const next=measure();if(gesture.d&&next.d)setZoom(zoom*next.d/gesture.d);const ratio=base/zoom/canvas.getBoundingClientRect().width;x-=(next.x-gesture.x)*ratio;y-=(next.y-gesture.y)*ratio;gesture=next;draw()};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);gesture=pointers.size?measure():null};
  canvas.onwheel=e=>{e.preventDefault();setZoom(zoom*(e.deltaY<0?1.1:1/1.1))};
  canvas.onkeydown=e=>{const delta=base/zoom/40;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();x+=e.key==='ArrowLeft'?delta:e.key==='ArrowRight'?-delta:0;y+=e.key==='ArrowUp'?delta:e.key==='ArrowDown'?-delta:0;draw()};
  dialog.querySelector('[data-reset]').onclick=()=>{zoom=1;slider.value=1;x=(image.naturalWidth-base)/2;y=(image.naturalHeight-base)/2;draw()};
  return await new Promise(resolve=>{const done=value=>{dialog.close();dialog.remove();if(dialog._returnEditor?.isConnected)dialog._returnEditor.showModal();resolve(value)};dialog.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>done(null));dialog.oncancel=e=>{e.preventDefault();done(null)};dialog.querySelector('[data-save]').onclick=()=>done({x,y,size:base/zoom,shape});if(editor?.open){editor.close();dialog._returnEditor=editor}dialog.showModal();draw()});
 }finally{if(local)URL.revokeObjectURL(url)}
}

window.CoachImageEditor=Object.freeze({prepareImage,editLogo});
})();
