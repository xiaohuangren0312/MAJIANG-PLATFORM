(() => {
'use strict';
const {byId:$,esc}=HqlUI;
const {page,zones,required}=JSON.parse($('options').textContent);
window.HqlDesigner={zones};
const name=id=>zones.find(z=>z[0]===id)?.[1]||'';
const frame=$('canvas'),panel=$('panel'),query=new URLSearchParams(location.search);
const undo=[],redo=[],json=JSON.stringify;
const control=key=>document.querySelector('[data-act="'+key+'"]');
const button=(key,text,disable=false)=>`<button class="border" data-act="${key}" ${disable?'disabled':''}>${text}</button>`;
const paths={
 layers:'M3 7l9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4',
 events:'M4 5h16v16H4z M8 3v5 M16 3v5 M4 10h16',
 settings:'M5 4v16 M12 4v16 M19 4v16 M2 8h6 M9 16h6 M16 9h6',
 grid:'M3 3h18v18H3z M9 3v18 M15 3v18 M3 9h18 M3 15h18',
 history:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l4 2'
};
for(const [key,path] of Object.entries(paths))
 document.querySelector('nav [data-act="'+key+'"]').innerHTML=`<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;
let state,layout,grid,events,eventId,device=innerWidth<760?'mobile':'desktop';
let selected=page==='home'?'ranking':zones[0][0],drawer='',readonly=false,source=null;
let ready=false,saved,timer,writing,conflict=false,toastTimer,zoom=0,busy=false,rendered=false;
const cols=()=>device==='desktop'?12:4;
const dirty=()=>saved!==json(layout);
const rows=()=>grid?.engine?frame.contentWindow.HqlGrid.snapshot(grid):[];
const chosen=()=>rows().find(r=>r.id===selected);
const historical=()=>state.history.find(h=>h.version===source)?.layout||{};
function toast(text){
 clearTimeout(toastTimer);
 $('toast').hidden=false;$('toast').textContent=text;
 toastTimer=setTimeout(()=>$('toast').hidden=true,4500);
}
function update(){
 $('status').textContent=conflict?'版本冲突，请刷新':writing?'保存中…':dirty()?'未保存':state.draft?'✓ 草稿已保存':'';
 $('state').textContent=source!==null?'历史 V'+source:readonly?'预览':state.draft||dirty()?'草稿':state.version?'使用中':'系统默认';
 $('version').textContent='V'+state.version+'　⌄';
 $('preview').textContent=readonly?'返回编辑':'预览';
 control('publish').disabled=busy||conflict||source!==null;
 control('undo').disabled=readonly||!undo.length;
 control('redo').disabled=readonly||!redo.length;
 document.querySelectorAll('[data-device]').forEach(b=>b.classList.toggle('active',b.dataset.device===device));
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.act===drawer));
 $('lines').disabled=$('guides').disabled=readonly;
 const item=chosen();
 $('current').textContent=readonly?'观众预览':item?name(selected)+'　'+item.w+' 列 × '+Math.ceil(item.h/6)+' 行':'';
}
function fit(){
 const width=Number($('width').value);
 if(!width)return;
 const stage=$('stage'),pad=innerWidth<=760?12:34;
 const scale=zoom||Math.min(1,(stage.clientWidth-pad)/width);
 const h=Math.max(420,Math.round((stage.clientHeight-pad)/scale));
 Object.assign(frame.style,{width:width+'px',height:h+'px',transform:'scale('+scale+')'});
 Object.assign($('surface').style,{width:width*scale+'px',height:h*scale+'px'});
 $('ratio').textContent=Math.round(scale*100)+'%';
}
function setDevice(next){
 device=next;zoom=0;
 const sizes=device==='mobile'?[320,375,390,430,768]:[1024,1280,1440,1600,1920,2560];
 $('width').replaceChildren(...sizes.map(w=>new Option(w+' px',w)));
 $('width').value=device==='mobile'?'390':'1440';
 refresh();
}
function refresh(){
 fit();grid=null;rendered=false;
 if(!state||!ready)return;
 update();draw();
 frame.contentWindow.postMessage({type:'hql-layout',eventId,page,readonly,
   layout:source===null?layout:historical()},location.origin);
}
function marks(){
 if(!grid?.el)return;
 const root=grid.el,item=chosen();
 root.classList.toggle('grid-lines',$('lines').checked);
 root.classList.toggle('guides',$('guides').checked);
 for(const n of grid.engine.nodes)n.el.classList.toggle('chosen',n.id===selected);
 root.querySelectorAll('.number-strip,.row-marks').forEach(n=>n.remove());
 if(!$('lines').checked)return;
 const strip=document.createElement('div'), ruler=document.createElement('div');
 strip.className='number-strip';ruler.className='row-marks';
 for(let c=0;c<cols();c++){
   const span=document.createElement('span');
   span.textContent=c+1;
   if(item&&c>=item.x&&c<item.x+item.w)span.className='hit';
   strip.append(span);
 }
 const step=device==='desktop'?48:24;
 for(let i=0;i<Math.min(500,Math.ceil(grid.getRow()/6));i++){
   const span=document.createElement('span');
   span.style.top=i*step+'px';span.textContent=i+1;
   if(item&&i*6<item.y+item.h&&(i+1)*6>item.y)span.className='hit';
   ruler.append(span);
 }
 root.append(strip,ruler);
}
function choose(id){selected=id;marks();update();draw()}
function attach(){
 grid=readonly?null:frame.contentDocument.querySelector('.layout-editing')?.gridstack;
 rendered=readonly||!!grid;
 if(!grid){update();draw();return}
 if(!chosen())selected=rows()[0]?.id;
 const root=grid.el;
 root.addEventListener('click',e=>{
   const cell=e.target.closest('[data-zone]');
   if(cell){e.preventDefault();choose(cell.dataset.zone)}
 });
 root.addEventListener('dblclick',()=>open('settings'));
 root.addEventListener('layout-select',e=>choose(e.detail));
 root.addEventListener('layout-sized',()=>{marks();update()});
 root.addEventListener('layout-over',e=>{
   const {x,w,y,h}=e.detail;
   root.querySelectorAll('.number-strip span').forEach((span,i)=>span.classList.toggle('hit',i>=x&&i<x+w));
   root.querySelectorAll('.row-marks span').forEach((span,i)=>span.classList.toggle('hit',i*6<y+h&&(i+1)*6>y));
 });
 root.addEventListener('layout-edited',e=>record(e.detail||rows(),!!e.detail));
 marks();update();draw();
}
window.addEventListener('message',e=>{
 if(e.source!==frame.contentWindow||e.origin!==location.origin)return;
 if(e.data?.type==='hql-ready'){ready=true;refresh()}
 if(e.data?.type==='hql-rendered')attach();
});
async function request(data){
 const res=await fetch('/api/page-layouts/'+page+'/',data?{
   method:'POST',headers:{'Content-Type':'application/json','X-CSRFToken':document.querySelector('[name=csrfmiddlewaretoken]').value},
   body:json({...data,revision:state.revision})
 }:{});
 const result=await res.json();
 if(res.status===409)conflict=true;
 if(!res.ok)throw Error(result.error||'无法读取页面版本');
 return result;
}
async function flush(){
 clearTimeout(timer);
 if(writing)await writing;
 if(conflict)throw Error('布局已被其他管理员修改，请刷新页面');
 if(!dirty())return;
 const data=structuredClone(layout);
 writing=request({action:'draft',layout:data});
 update();
 try{state=await writing;saved=json(data)}
 finally{writing=null;update()}
 if(dirty())await flush();
}
function queue(){
 clearTimeout(timer);
 timer=setTimeout(()=>flush().catch(err=>toast(err.message)),700);
 update();
}
function record(list,redraw=true){
 if(readonly||busy||conflict)return;
 const next=structuredClone(layout);
 if(list)next[device]=list;
 else delete next[device];
 if(json(next)===json(layout))return;
 undo.push(layout);if(undo.length>60)undo.shift();
 redo.length=0;layout=next;queue();
 if(redraw)refresh();else{marks();draw()}
}
function travel(from,to){
 if(!from.length||readonly)return;
 to.push(layout);layout=from.pop();queue();refresh();
}
function section(title,html){
 panel.hidden=false;
 panel.innerHTML=`<div class="row"><h2>${title}</h2><button data-act="close" aria-label="关闭面板">✕</button></div><hr>${html}`;
}
function diff(){
 return ['desktop','mobile'].map(key=>{
   const before=state.layout[key],after=layout[key],changes=[];
   if(json(before)!==json(after)){
     if(!after)changes.push('恢复系统默认');
     else{
       const ids=before?.map(i=>i.id)||zones.map(z=>z[0]),now=after.map(i=>i.id);
       for(const id of ids)if(!now.includes(id))changes.push('隐藏 '+name(id));
       for(const id of now)if(!ids.includes(id))changes.push('显示 '+name(id));
       for(const r of after){
         const old=before?.find(t=>t.id===r.id);
         if(!old||old.x!==r.x||old.y!==r.y||old.w!==r.w)changes.push(name(r.id)+' · 第 '+(r.x+1)+' 列起，宽 '+r.w+' 列');
       }
       if(!changes.length)changes.push('调整分区高度');
     }
   }
   return `<h3>${key==='desktop'?'电脑':'手机'}</h3><p class="help">${changes.join('<br>')||'保持不变'}</p>`;
 }).join('');
}
function draw(){
 if(!drawer){panel.hidden=true;return}
 const list=rows(),item=chosen();
 const entry=(id,text)=>`<button class="tile ${selected===id?'active':''}" data-key="${id}">${name(id)}<small>${text}</small></button>`;
 if(drawer==='layers'||drawer==='add'){
   const unused=zones.filter(z=>!list.some(n=>n.id===z[0]));
   section(drawer==='layers'?'页面结构':'添加分区',
     (drawer==='layers'?list.map(n=>entry(n.id,n.w+' 列')).join('')+'<hr>':'')+
     (unused.length?'<h3>已隐藏</h3>'+unused.map(z=>entry(z[0],'＋ 添加')).join(''):'<small>所有分区均已显示</small>')+
     '<hr>'+button('reset','恢复当前设备默认布局',!layout[device]));
 }else if(drawer==='settings'){
   const min=zones.find(z=>z[0]===selected)?.[2];
   section('分区设置',!item?'<p>请先选择分区</p>':
     `<h2>${name(selected)}</h2><h3>布局宽度</h3><select id="span" aria-label="布局宽度">
     ${Array.from({length:cols()},(_,i)=>i+1).filter(n=>n>=(device==='mobile'?4:min)).map(n=>`<option value="${n}" ${item.w===n?'selected':''}>${n} 列 ${n===cols()?'· 整行':n===6?'· 半宽':''}</option>`).join('')}</select>
     <p>高度随内容调整</p><hr><div class="row">${button('up','↑ 上移',item.id===list[0]?.id)}${button('down','↓ 下移',item.id===list.at(-1)?.id)}</div>
     <hr>${button('hide','隐藏分区',required.includes(item.id)||list.length===1)}
     ${required.includes(item.id)?'<p class="help">页面主要内容，需保留。</p>':''}`);
 }else if(drawer==='events'){
   section('预览赛事','<select aria-label="预览赛事" id="event">'+events.map(t=>`<option value="${esc(t.id)}" ${eventId===t.id?'selected':''}>${esc(t.name)}</option>`).join('')+'</select><p class="help">切换赛事只影响预览。发布范围为当前场馆。</p>');
 }else if(drawer==='grid'){
   section('网格设置',`<p>${cols()} 列 · 纵向 ${cols()===4?4:8} px 吸附</p><p>模块间距 ${cols()===4?12:16} px</p><p>行高随内容自动伸缩</p>
     <label><input type="checkbox" data-check="lines" ${$('lines').checked?'checked':''}> 显示行列网格</label>
     <label><input type="checkbox" data-check="guides" ${$('guides').checked?'checked':''}> 拖动时显示辅助线</label>`);
 }else if(drawer==='history'){
   section('版本记录',[...state.history,{version:0,actor:'系统默认',time:null}].map(h=>
     `<button data-ver="${h.version}" class="tile ${h.version===source?'active':''}">V${h.version}　${h.version===state.version?'使用中':''}<small>${esc(h.actor)}<br>${h.time?new Date(h.time).toLocaleString('zh-CN'):''}</small></button>`).join('')+
     (source!==null&&source!==state.version?'<p class="help">恢复后会生成 V'+(state.version+1)+'，替换当前草稿。保留已发布历史。</p>'+button('rollback','恢复 V'+source,!rendered):'')+button('edit','返回编辑'));
 }else if(drawer==='publish'){
   section('确认发布',`<h3>${esc(document.querySelector('.venue').textContent.split('　')[0])} · 全部赛事</h3>
     <p>V${state.version} → V${state.version+1}</p>${diff()}<p>已打开的观众页将自动更新。</p>
     <button class="primary" data-act="commit" ${!rendered||busy||json(layout)===json(state.layout)?'disabled':''}>确认发布 V${state.version+1}</button>${button('edit','继续编辑')}`);
 }
}
function open(key){
 drawer=key;draw();update();fit();
}
function mode(key,ver=null){
 readonly=key!=='edit';source=ver;
 drawer=['history','publish'].includes(key)?key:'';
 refresh();
}
function confirmRestore(){
 const box=$('confirm');
 box.querySelector('h2').textContent='恢复 V'+source+'？';
 box.querySelector('p').textContent='当前场馆此页面的电脑、手机布局将同时恢复，替换当前草稿，生成 V'+(state.version+1)+'。';
 box.returnValue='cancel';box.showModal();
 return new Promise(resolve=>box.onclose=()=>resolve(box.returnValue==='ok'));
}
async function commit(action){
 if(!rendered||!readonly||busy||conflict)return;
 if(action==='rollback'&&!await confirmRestore())return;
 busy=true;update();
 try{
   await flush();
   state=await request({action,source,layout});
   layout=structuredClone(state.layout);saved=json(layout);
   undo.length=redo.length=0;
   mode('edit');toast('已发布 V'+state.version);
 }finally{busy=false;update();draw()}
}
function rearrange(action){
 const list=rows(),i=list.findIndex(r=>r.id===selected);
 if(i<0)return;
 if(action==='hide'){
   list.splice(i,1);
   if(page==='home'&&!list.some(r=>['results','ranking','spotlight'].includes(r.id)))return toast('请保留赛果、排行或选手聚焦之一');
 }else{
   const j=i+(action==='up'?-1:1);
   if(!list[j])return;
   [list[i],list[j]]=[list[j],list[i]];
 }
 let x=0,y=0,height=0;
 for(const r of list){
   if(x+r.w>cols()){x=0;y+=height;height=0}
   r.x=x;r.y=y;x+=r.w;height=Math.max(height,r.h);
 }
 record(list);
}
async function click(e){
 const el=e.target.closest('button');
 if(!state||!el||el.disabled||busy)return;
 const {act,device:next,ver,key}=el.dataset;
 if(next)return setDevice(next);
 if(ver!=null)return mode('history',Number(ver));
 if(key&&grid){
   const list=rows();selected=key;
   if(!list.some(r=>r.id===key)){
     list.push({id:key,x:0,y:grid.getRow(),w:cols(),h:10});record(list);
   }else{
     choose(key);
     grid.engine.nodes.find(n=>n.id===key).el.scrollIntoView({block:'center'});
   }
   return open('settings');
 }
 if(!act)return;
 if(act==='undo')return travel(undo,redo);
 if(act==='redo')return travel(redo,undo);
 if(act==='preview')return mode(readonly?'edit':'preview');
 if(act==='edit'||act==='close'&&readonly)return mode('edit');
 if(act==='close')return open('');
 if(act==='publish'){await flush();return mode('publish')}
 if(act==='commit')return commit('publish');
 if(act==='rollback')return commit('rollback');
 if(['plus','minus','fit'].includes(act)){
   zoom=act==='fit'?0:Math.min(2,Math.max(.15,parseInt($('ratio').textContent)/100+(act==='plus'?.1:-.1)));
   return fit();
 }
 if(act==='reset')return record(null);
 if(['up','down','hide'].includes(act))return rearrange(act);
 if(readonly&&act!=='history'&&act!=='events')mode('edit');
 if(act==='history'&&source!==null)return mode('edit');
 open(drawer===act?'':act);
}
document.addEventListener('click',e=>click(e).catch(err=>toast(err.message)));
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='width'){zoom=0;return refresh()}
 if(el.id==='event'){eventId=el.value;return refresh()}
 if(el.id==='span'&&grid){
   const node=grid.engine.nodes.find(n=>n.id===selected);
   const w=Number(el.value);
   grid.update(node.el,{w,x:Math.min(node.x,cols()-w)});
   requestAnimationFrame(()=>record(rows(),false));
   return;
 }
 if(el.dataset.check)$(el.dataset.check).checked=el.checked;
 marks();draw();
});
new ResizeObserver(fit).observe($('stage'));
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('confirm').open)readonly?mode('edit'):open('');
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
   e.preventDefault();e.shiftKey?travel(redo,undo):travel(undo,redo);
 }
});
async function init(){
 const [info,data]=await Promise.all([request(),fetch('/data.json').then(r=>r.json())]);
 state=info;events=data.tournaments;eventId=data.defaultEventId||events[0]?.id;
 layout=structuredClone(state.draft??state.layout);saved=json(layout);
 setDevice(device);
 const initial=query.get('mode');
 if(initial==='preview')readonly=true;
 if(initial==='history')drawer='history';
 update();draw();
 frame.src='/manage/home-layout/preview/';
}
init().catch(err=>toast('无法加载画布：'+err.message));
})();
