function scheduleToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
const {one: $, esc} = window.HqlUI;
let events=[],event=null,page=new URLSearchParams(location.search).get('page')||'dashboard',opened=null,preview=null,accountAdmin=false,resourceMatchId=new URLSearchParams(location.search).get('match');
let scheduleFilter={date:"",query:"",state:"all"};

// Keep routes synchronous. Dashboard shortcuts focus controls as soon as a page opens.
const adminRoutes = Object.freeze({
 dashboard: {title:'功能总览'},
 overview: {title:'赛事概览', mount:overview},
 roster: {title:'队伍选手', mount:roster},
 rules: {title:'计分规则', mount:rules, permission:'rule'},
 schedule: {title:'赛程战果', mount:schedule},
 resources: {title:'对局资料', mount:resources},
 settle: {title:'阶段结算', mount:settle, permission:'settlement-preview'},
 lifecycle: {title:'赛事归档', mount:lifecycle},
 access: {title:'赛事授权', mount:access, permission:'coach-manage'},
 pairing: {mount:pairing, permission:'pairing-preview'}
});
const pages=Object.fromEntries(Object.entries(adminRoutes).filter(([,route])=>route.title).map(([id,route])=>[id,route.title]));
function canOpenPage(id){
 if(!Object.hasOwn(adminRoutes,id))return false;
 const permission=adminRoutes[id].permission;
 return !event||!permission||can(permission);
}
function tableLabel(n){let out='';for(n=Number(n);n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out}
function tableName(n){return event?.document?.tables?.find(t=>t.number===Number(n))?.name||(tableLabel(n)+'桌')}
const pt=n=>(n/10).toFixed(1),team=id=>event.document.teams.find(x=>x.id===id)?.name||'未分配',player=id=>event.document.players.find(x=>x.id===id)?.name||'待公布';
function options(items,selected=''){return items.map(x=>`<option value="${esc(x.id)}" ${x.id===selected?'selected':''}>${esc(x.name)}</option>`).join('')}
function notice(s,error=false){const box=$('#message');box.textContent=(error?'无法保存：':'')+s;box.classList.toggle('error',error);box.setAttribute('role',error?'alert':'status');if(error)box.scrollIntoView({block:'nearest',behavior:'smooth'})}
async function api(url,body){const csrf=HqlUI.csrf();const r=await fetch(url,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-CSRFToken':csrf||''},body:body?JSON.stringify(body):undefined});if(r.status===401){location.href='/login/';throw Error('登录已过期')}const data=await r.json();if(!r.ok){if(r.status===409&&body&&typeof workspaceConflict==='function')workspaceConflict(url,body,data);throw Error(data.error||'操作失败，请刷新重试');}return data}
function defaultManagementEvent(items){return [...items].sort((a,b)=>Number(a.archived)-Number(b.archived)||(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0)||String(b.id).localeCompare(String(a.id)))[0]?.id}
let loadGeneration=0;
async function load(id){
 document.querySelectorAll('.overview-edit-dialog[open]').forEach(dialog=>dialog.close());
 $('#overview-tools').hidden=true;const generation=++loadGeneration;$('#content').setAttribute('aria-busy','true');$('#content').innerHTML='<p>正在加载赛事…</p>';$('#nav').querySelectorAll('button').forEach(b=>b.disabled=true);
 const listing=await api('/api/events/');if(generation!==loadGeneration)return;
 const preferred=id||event?.id||new URLSearchParams(location.search).get('event'),chosen=listing.events.some(e=>e.id===preferred)?preferred:defaultManagementEvent(listing.events);
 const next=chosen?await api('/api/events/'+chosen+'/'):null;if(generation!==loadGeneration)return;
 events=listing.events;accountAdmin=listing.canManageAccounts;$('#new-event').hidden=!listing.canCreateEvent;event=next;
 if(event?.managementDocument){event.document=event.managementDocument;delete event.managementDocument;delete event.historyDisplay;}
 $('#events').innerHTML=options(events,chosen);$('#events').value=event?.id||'';refreshEventBrand();workspaceRestorePosterContext();render();$('#content').setAttribute('aria-busy','false');
}
async function command(action,b={}){await api('/api/events/'+event.id+'/',{action,revision:event.revision,...b});preview=null;await load(event.id);notice('已保存')}
function form(id,handler){const f=$('#'+id);if(f)f.onsubmit=async e=>{e.preventDefault();const button=f.querySelector('button[type=submit],button:not([type])');if(button)button.disabled=true;try{await settingsSave(f,()=>handler(new FormData(f)))}catch(e){notice(e.message,true)}finally{if(button)button.disabled=false}}}
function click(selector,fn){const el=$(selector);if(el)el.onclick=async()=>{try{await fn()}catch(e){notice(e.message,true)}}}
function render(){
 window.scrollTo({top:0,behavior:'instant'});
 $('#message').textContent='';
 $('#content').classList.remove('workspace-score');
 const posterLink=document.querySelector('a[href^="/manage/posters/"]');if(posterLink)posterLink.href='/manage/posters/?'+new URLSearchParams({event:event?.id||'',type:'lineup'});

 if(!canOpenPage(page))page='overview';
 $('#content').dataset.layoutPage=page;
 $('#nav').innerHTML=Object.entries(pages).filter(([id])=>canOpenPage(id))
.map(([k,v])=>`<button data-page="${k}" class="${page===k?'active':''}">${v}</button>`).join('');document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page=b.dataset.page;opened=null;preview=null;render()});
 $('#overview-tools').hidden=page!=='overview';
 if(page==='dashboard'){
  const host=document.createElement('div');$('#content').replaceChildren(host);
  import('/assets/feature-dashboard.js?v=page-catalog1').then(module=>{if(host.isConnected)module.showDashboard(host)}).catch(()=>{if(host.isConnected)notice('功能总览加载失败，请刷新重试',true)});
  if(event)enforcePermissions();
  return;
 }
 if(!event){$('#content').innerHTML='<h1>暂无可管理赛事</h1><p>场馆管理员可以创建赛事；其他账号请联系场馆管理员授权。</p>';return}

 adminRoutes[page].mount();
 if(page==='schedule')matchdayLivePanel();
 enforcePermissions();
 workspaceContextBar();
 workspaceRetainedPanel();
 settingsTrack();
}
function refreshEventBrand(){const img=document.querySelector('header strong img');if(img)img.src=event?'/brand/events/'+event.id+'/logo?v='+event.revision+'&t='+Date.now():'/brand/logo'}
$('#events').onchange=async()=>{if(!await settingsCanLeave()||!await workspaceCanLeave()||!await resourceCanLeave()){$('#events').value=event?.id||'';return}resourceUI.eventId=null;scheduleFilter={date:'',query:'',state:'all'};document.querySelectorAll('dialog[open]').forEach(d=>d.close());opened=null;preview=null;load($('#events').value).catch(e=>notice(e.message,true))};$('#new-event').onclick=async()=>{try{const r=await api('/api/rule-templates/');let host=$('#creation-rule');if(!host){host=document.createElement('label');host.id='creation-rule';$('#event-form').prepend(host)}host.innerHTML='计分规则<select name="ruleTemplateId">'+options(r.templates)+'</select>';openCreationDialog()}catch(e){notice(e.message,true)}};$('#close-create').onclick=()=>$('#create-event').close();form('event-form',async f=>{const e=await api('/api/events/',{...Object.fromEntries(f),isTest:f.has('isTest')});$('#create-event').close();page='overview';await load(e.id);notice('已创建草稿赛事')});
load().then(()=>{
 if(page==='overview' && location.hash==='#overview-edit-venue')$('#overview-edit-venue')?.click();
}).catch(e=>notice(e.message,true));
