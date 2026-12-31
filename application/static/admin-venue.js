form('brand-form',uploadVenueLogo);
let venueSettingsRevision=null;
const venueForm=document.getElementById('venue-settings-form');
if(venueForm){
 const loadVenue=async()=>{const values=await api('/api/brand/settings/');venueSettingsRevision=values.revision;for(const key of ['name','english','tagline'])venueForm.elements[key].value=values[key]||'';settingsAccept(venueForm)};
 loadVenue().catch(e=>notice(e.message,true));
 const imageForm=document.getElementById('brand-form'),imageInput=imageForm?.elements.image;
 if(imageForm){imageForm.querySelector('button').remove();imageInput.required=false;imageForm.onsubmit=e=>e.preventDefault();venueForm.append(...imageForm.children);imageForm.remove();const h=document.querySelector('.overview-default-logo>h3');if(h)imageInput.closest('label').before(h);venueForm.querySelector('button[type=submit]').textContent='保存修改';const preview=document.createElement('img');preview.src='/brand/logo';preview.alt='场馆 Logo';preview.width=80;preview.height=80;imageInput.closest('label').before(preview);let url=null;imageInput.onchange=()=>{if(url)URL.revokeObjectURL(url);url=imageInput.files[0]?URL.createObjectURL(imageInput.files[0]):null;preview.src=url||'/brand/logo'};}
 form('venue-settings-form',async f=>{if(venueSettingsRevision===null)throw Error('设置尚未加载，请刷新');const image=f.get('image');if(image?.size>5*1024*1024)throw Error('图片不能超过5MB');if(image?.size&&!['image/png','image/jpeg','image/webp'].includes(image.type))throw Error('请选择 PNG、JPEG 或 WebP 图片');const values=await api('/api/brand/settings/',{name:f.get('name'),english:f.get('english'),tagline:f.get('tagline'),revision:venueSettingsRevision});venueSettingsRevision=values.revision;settingsAccept(venueForm);if(image?.size){try{const data=new FormData();data.set('image',image);await uploadVenueLogo(data)}catch(error){throw Error('文字已保存；图片未保存：'+error.message)}}settingsDrafts.get(venueForm).busy=false;location.reload()});
}


async function uploadVenueLogo(body){
 const csrf=HqlUI.csrf();
 const response=await fetch('/api/brand/logo/',{method:'POST',headers:{'X-CSRFToken':csrf||''},body});
 if(response.status===401)throw Error('登录已过期，请重新登录');
 const result=await response.json();if(!response.ok)throw Error(result.error||'上传失败');
 const stamp=Date.now();
 document.querySelectorAll('img[src^="/brand/logo"]').forEach(img=>img.src='/brand/logo?t='+stamp);
 if(event&&!event.document.eventLogo)document.querySelectorAll('.event-logo-preview img').forEach(img=>img.src='/brand/events/'+event.id+'/logo?v='+event.revision+'&t='+stamp);
 notice('场馆 Logo 已更新');
}
