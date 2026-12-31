(()=>{
'use strict';
const {byId:$,one}=window.HqlUI;
const {api,syncTabs,downloadPNG,options}=window.PosterWorkspace;
const params=new URLSearchParams(location.search);
const preview=one('.poster-preview'),download=$('poster-download');
$('poster-match-label').hidden=true;$('poster-templates').hidden=true;preview.classList.add('daily-preview');$('poster-refresh').textContent='刷新战报';
let data=null,generation=0,ready=false,busy=false;
function status(s,single=false){const node=$('poster-status');node.textContent=s;node.classList.toggle('ready-single',single)}
function url(){return '/api/posters/'+$('poster-event').value+'/daily/?'+new URLSearchParams({date:$('poster-day').value})}
function sync(){
 let caption=document.querySelector('.report-event-name');
 if(!caption){caption=document.createElement('small');caption.className='mobile-six report-event-name';$('poster-day').parentElement.after(caption)}
 caption.textContent=$('poster-event').selectedOptions[0]?.textContent||'';
 syncTabs('daily');
}
async function draw(token){
 const snapshot=data;
 const result=await window.DailyPosterRenderer.render(snapshot);
 if(token!==generation)return;
 preview.replaceChildren(...result.canvases);ready=true;download.disabled=busy;
 status('预览已生成 · 共 '+result.canvases.length+' 张'+(result.missingImages?' · 部分队标加载失败，已使用文字标识':''),result.canvases.length===1&&!result.missingImages);
}
async function load(){const token=++generation;ready=false;download.disabled=true;preview.replaceChildren();data=null;sync();if(!$('poster-event').value){status('暂无可管理赛事');return}status('正在生成战报…');try{const value=await api(url());if(token!==generation)return;data=value;const selected=value.date,days=[...new Set([...value.days,selected])].sort();$('poster-day').replaceChildren(...days.map(d=>new Option(d,d)));$('poster-day').value=selected;sync();if(!value.matches.length){status('该日暂无已发布战果');return}await draw(token)}catch(e){if(token===generation)status(e.message)}}
$('poster-event').onchange=()=>{$('poster-day').replaceChildren();load()};$('poster-day').onchange=load;$('poster-refresh').onclick=load;
download.onclick=async()=>{if(!ready||busy)return;busy=true;download.disabled=true;const token=generation;try{const latest=await api(url());if(token!==generation)return;if(JSON.stringify(latest)!==JSON.stringify(data)){await load();status('赛果已更新，请核对新预览后下载。');return}const canvases=[...preview.querySelectorAll('canvas')];for(let i=0;i<canvases.length;i++){const blob=await new Promise(resolve=>canvases[i].toBlob(resolve,'image/png'));if(token!==generation)return;if(!blob)throw Error('导出失败，请重试');downloadPNG(blob,data.name+'-'+data.date+'-当日战报-'+(i+1)+'.png');}status('已导出 '+canvases.length+' 张 PNG；如浏览器询问，请允许多文件下载。')}catch(e){status(e.message)}finally{busy=false;download.disabled=!ready}};
api('/api/posters/').then(value=>{options($('poster-event'),value.events.map(e=>[e.id,e.name]));if(value.events.some(e=>e.id===params.get('event')))$('poster-event').value=params.get('event');if(params.get('date'))$('poster-day').append(new Option(params.get('date'),params.get('date')));load()}).catch(e=>status(e.message));
})();
