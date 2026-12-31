(()=>{
'use strict';
const context=new URLSearchParams(location.search);

const {byId:$}=window.HqlUI;
const {api,options,table,downloadPNG}=window.PosterWorkspace;
const syncTabs=()=>window.PosterWorkspace.syncTabs('lineup');
const canvas=$('poster-canvas'),download=$('poster-download');
let data=null,match=null,generation=0,ready=false,busy=false;
const images=new Map(),fallback='/assets/player-default.png';
const template=()=>document.querySelector('[name="poster-template"]:checked').value;
function lineupTheme(value){
 const code=String(value??'').trim().toUpperCase().replace(/桌$/,'');
 const number=/^\d+$/.test(code)?Number(code):/^[A-Z]+$/.test(code)?[...code].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0):1;
 return number>0&&number%2===0?'wood':'ink';
}
function notice(t,error=false,action){showPageError($('page-error'),error?t:'',action);$('poster-status').textContent=error?'':t}
function image(url){
 const u=new URL(url,location.origin);if(u.origin!==location.origin)throw Error('头像地址不属于本站');
 if(!images.has(u.href))images.set(u.href,new Promise((resolve,reject)=>{
 const im=new Image();const timer=setTimeout(()=>{images.delete(u.href);reject(Error('图片加载超时'))},15000);
 im.onload=()=>{clearTimeout(timer);resolve(im)};im.onerror=()=>{clearTimeout(timer);images.delete(u.href);reject(Error('图片加载失败'))};im.src=u.href;
 }));return images.get(u.href);
}
function clear(){ready=false;download.disabled=true;canvas.hidden=true}
function chooseDay(preferred){
 const days=[...new Set(data.matches.map(m=>m.date))];
 options($('poster-day'),days.map(d=>[d,d]));
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
 $('poster-day').value=days.includes(preferred)?preferred:(days.find(d=>d>=today)||days.at(-1)||'');
 chooseMatch(context.get('match'));context.delete('match');
}
function chooseMatch(preferred){
 const rows=data.matches.filter(m=>m.date===$('poster-day').value);
 options($('poster-match'),rows.map(m=>[m.id,`${m.time} · ${m.tableName||table(m.table)+"桌"} · 第${m.game}半庄 · ${m.stageName}`]));
 if(rows.some(m=>m.id===preferred))$('poster-match').value=preferred;
 syncTabs();draw();
}
async function load(){
 const token=++generation;clear();data=null;match=null;$('poster-warning').hidden=true;
 const id=$('poster-event').value,day=context.get('date')||$('poster-day').value,mid=$('poster-match').value;context.delete('date');
 options($('poster-day'),[]);options($('poster-match'),[]);
 if(!id){notice('暂无可管理的赛事');return}
 notice('正在读取名单…');
 try{const value=await api('/api/posters/'+id+'/');if(token!==generation)return;data=value;chooseDay(day);if(value.matches.some(m=>m.id===mid&&m.date===$('poster-day').value)){$('poster-match').value=mid;draw()}}
 catch(e){if(token===generation)notice(e.message,true)}
}
async function draw(){
 syncTabs();
 const token=++generation;clear();match=data?.matches.find(m=>m.id===$('poster-match').value)||null;
 $('poster-warning').hidden=true;
 if(!match){notice('该比赛日暂无场次');return}
 if(!match.complete){
  const count=match.players.filter(p=>p.playerId).length;
  const missing=match.players.filter(p=>!p.playerId).map(p=>[match.seatOrderKnown&&p.wind?p.wind+'家':'',p.teamName].filter(Boolean).join(' · ')).filter(Boolean);
  const link=match.canArrange?{label:'去安排出战名单',href:'/coach/lineups/?'+new URLSearchParams({event:data.id,date:match.date})}:null;
  notice('出战名单已安排 '+count+'/4'+(missing.length?'，待补：'+missing.join('、'):'，还需安排 '+(4-count)+' 人'),true,link);return
 }
 const current=match,mode=template(),theme=mode==='versus'?'ink':lineupTheme(match.table);notice('正在生成预览…');
 if(current.private){$('poster-warning').hidden=false;$('poster-warning').textContent='本场包含尚未公开的出战名单。下载后请勿提前发布。'}
 try{
 let failed=0;
 const avatars=await Promise.all(current.players.map(async p=>{try{return await image(p.imageUrl)}catch(e){if(p.imageUrl===fallback)throw e;failed++;return image(fallback)}}));
 const [logo,landscape,texture,foliage]=await Promise.all([image('/brand/logo'),image(theme==='wood'?'/assets/wood-mountains-v2.png':'/assets/matchday-landscape.png').catch(()=>null),mode==='versus'?image('/assets/poster-drybrush.png'):Promise.resolve(null),theme==='wood'?image('/assets/wood-maple-v2.png').catch(()=>null):Promise.resolve(null)]);
 if(token!==generation)return;
 const out=window.LineupPosterRenderer.render({data,match:current,mode,theme,avatars,logo,landscape,texture,foliage});
 canvas.dataset.posterTheme=theme;canvas.width=out.width;canvas.height=out.height;canvas.getContext('2d').drawImage(out,0,0);canvas.hidden=false;
 ready=true;download.disabled=busy;
 const defaults=current.players.filter(p=>p.imageUrl===fallback).length;
 notice(failed?`${failed} 张头像加载失败，已使用默认头像；可刷新重试。`:`预览已生成${defaults?' · '+defaults+' 位选手使用默认头像':''}`);
 }catch(e){if(token===generation)notice(e.message+'，请刷新重试',true)}
}
$('poster-event').onchange=load;
$('poster-day').onchange=()=>chooseMatch();
$('poster-match').onchange=draw;
document.querySelectorAll('[name="poster-template"]').forEach(r=>r.onchange=draw);
$('poster-refresh').onclick=()=>{images.clear();load()};
download.onclick=async()=>{
 if(!ready||!match||busy)return;
 busy=true;download.disabled=true;
 const token=generation,id=data.id,mid=match.id,old=JSON.stringify({name:data.name,match});
 try{
 const latest=await api('/api/posters/'+id+'/');
 if(token!==generation)return;
 const updated=latest.matches.find(m=>m.id===mid);
 if(JSON.stringify({name:latest.name,match:updated})!==old){data=latest;chooseMatch(mid);if(updated?.complete)notice('名单或赛事信息已更新，请核对新预览后再下载。');return}
 if(match.private&&!confirm('本场包含未公开名单。海报下载后请勿提前发布，是否继续下载？'))return;
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(token!==generation)return;
 if(!blob)throw Error('图片导出失败');
 downloadPNG(blob,`${data.name}-${match.date}-${match.tableName||table(match.table)+"桌"}-第${match.game}半庄-${template()==='ink'?'竖版':'横版'}.png`);
 notice('已生成 PNG；手机可在下载文件中保存图片。');
 }catch(e){notice(e.message,true)}finally{busy=false;download.disabled=!ready}
};
api('/api/posters/').then(value=>{
 options($('poster-event'),value.events.map(e=>[e.id,e.name]));if(value.events.some(e=>e.id===context.get('event')))$('poster-event').value=context.get('event');load();
}).catch(e=>{clear();notice(e.message,true)});
})();
