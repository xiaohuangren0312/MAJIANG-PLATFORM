function scheduleToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
const $=s=>document.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let events=[],event=null,page=new URLSearchParams(location.search).get('page')||'dashboard',opened=null,preview=null,accountAdmin=false,resourceMatchId=new URLSearchParams(location.search).get('match');
const pages={dashboard:'功能总览',overview:'赛事概览',roster:'队伍选手',rules:'计分规则',schedule:'赛程战果',resources:'对局资料',settle:'阶段结算',lifecycle:'赛事归档',access:'赛事授权'};
function tableLabel(n){let out='';for(n=Number(n);n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out}
function tableName(n){return event?.document?.tables?.find(t=>t.number===Number(n))?.name||(tableLabel(n)+'桌')}
const pt=n=>(n/10).toFixed(1),team=id=>event.document.teams.find(x=>x.id===id)?.name||'未分配',player=id=>event.document.players.find(x=>x.id===id)?.name||'待公布';
function options(items,selected=''){return items.map(x=>`<option value="${esc(x.id)}" ${x.id===selected?'selected':''}>${esc(x.name)}</option>`).join('')}
function notice(s,error=false){const box=$('#message');box.textContent=(error?'无法保存：':'')+s;box.classList.toggle('error',error);box.setAttribute('role',error?'alert':'status');if(error)box.scrollIntoView({block:'nearest',behavior:'smooth'})}
async function api(url,body){const csrf=document.cookie.split('; ').find(x=>x.startsWith((window.HQL_BRAND?.csrfCookie||'csrftoken')+'='))?.split('=')[1];const r=await fetch(url,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-CSRFToken':csrf||''},body:body?JSON.stringify(body):undefined});if(r.status===401){location.href='/login/';throw Error('登录已过期')}const data=await r.json();if(!r.ok){if(r.status===409&&body&&typeof workspaceConflict==='function')workspaceConflict(url,body,data);throw Error(data.error||'操作失败，请刷新重试');}return data}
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
 if(page!=='pairing'&&!Object.hasOwn(pages,page))page='overview';
 $('#content').dataset.layoutPage=page;
 if(event&&({pairing:'pairing-preview',rules:'rule',settle:'settlement-preview',access:'coach-manage'}[page])&&!can({pairing:'pairing-preview',rules:'rule',settle:'settlement-preview',access:'coach-manage'}[page]))page='overview';
 $('#nav').innerHTML=Object.entries(pages).filter(([k])=>!event||!({pairing:'pairing-preview',rules:'rule',settle:'settlement-preview',access:'coach-manage'}[k])||can({pairing:'pairing-preview',rules:'rule',settle:'settlement-preview',access:'coach-manage'}[k])).map(([k,v])=>`<button data-page="${k}" class="${page===k?'active':''}">${v}</button>`).join('');document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page=b.dataset.page;opened=null;preview=null;render()});
 $('#overview-tools').hidden=page!=='overview';
 if(page==='dashboard'){
  const host=document.createElement('div');$('#content').replaceChildren(host);
  import('/assets/feature-dashboard.js?v=dashboard-tasks1').then(module=>{if(host.isConnected)module.showDashboard(host)}).catch(()=>{if(host.isConnected)notice('功能总览加载失败，请刷新重试',true)});
  if(event)enforcePermissions();
  return;
 }
 if(!event){$('#content').innerHTML='<h1>暂无可管理赛事</h1><p>场馆管理员可以创建赛事；其他账号请联系场馆管理员授权。</p>';return}
 ({overview,roster,rules,schedule,resources,pairing,settle,lifecycle,access})[page]();if(page==='overview'){eventBrandPanel();workspaceOverviewSettings();eventTableSettings();lineupPublicationSettings();}if(page==='schedule')matchdayLivePanel();enforcePermissions();workspaceContextBar();workspaceRetainedPanel();settingsTrack();
}
function lineupPublicationSettings(){
 if(event.kind!=='team'||event.archived||event.document.archiveRevision||event.document.historySnapshot||!can('coach-manage'))return;
 const panel=document.createElement('details');
 panel.className='card';
 panel.innerHTML=`<summary>出战名单公布设置</summary><form id="lineup-publication-form"><label>当天首场前多少分钟公布<input name="minutes" type="number" min="0" max="10080" step="1" required value="${esc(event.document.lineupLeadMinutes??120)}"></label><button type="submit">保存公布设置</button></form>`;
 $('#content').append(panel);
 form('lineup-publication-form',async fields=>{
  const selected=event;
  await api('/api/coach/lineups/'+selected.id+'/',{revision:selected.revision,lineupLeadMinutes:Number(fields.get('minutes'))});
  if(event===selected){await load(selected.id);notice('出战名单公布设置已保存')}
 });
}
function legacyOverview(){const d=event.document;$('#content').innerHTML=`<div class="overview-heading"><div class="overview-heading-copy"><div class="eyebrow">TOURNAMENT</div><h1>${esc(event.name)}</h1><p>${event.kind==='team'?'团体赛':'个人赛'} · ${event.isTest?'测试赛事':'正式赛事'} · ${event.archived?'已归档':event.completed?'已结束':'进行中'} · <span class="tag">${event.public?'已公开':'赛事草稿'}</span></p></div><div class="actions overview-heading-actions"><button class="primary" id="visibility">${event.public?'设为不公开':'公开赛事'}</button><a target="_blank" href="/#home?event=${event.id}">查看观众端</a></div></div><div class="card"><h2>阶段管理</h2>${d.stages.map(s=>`<form data-stage-edit="${s.id}"><div class="grid"><label>阶段名称<input name="name" value="${esc(s.name)}" required ${s.locked?'disabled':''}></label><label>晋级至前几名<input name="advanceCount" type="number" min="0" value="${s.advanceCount||0}" ${s.locked?'disabled':''}></label></div><button ${s.locked?'disabled':''}>${s.locked?'已结算锁定':'保存阶段设置'}</button>${!s.locked&&can('stage-delete')?`<button class="danger" type="button" data-delete-stage="${esc(s.id)}">删除阶段</button>`:''}</form>`).join('')}</div><div class="grid"><div class="card"><h3>名单</h3><p>${d.teams.length} 支队伍 · ${d.players.length} 名选手</p></div><div class="card"><h3>战果</h3><p>${d.matches.filter(m=>m.state==='published'&&m.hasResult!==false).length} 场已发布 / ${d.matches.length} 场已安排</p></div></div>`;document.querySelectorAll('[data-stage-edit]').forEach(f=>{f.onsubmit=async e=>{e.preventDefault();try{const values=new FormData(f);await settingsSave(f,()=>command('stage-update',{id:f.dataset.stageEdit,name:values.get('name'),advanceCount:Number(values.get('advanceCount')),tableNumbers:values.getAll('tableNumbers').map(Number)}))}catch(e){notice(e.message,true)}}});document.querySelectorAll('[data-delete-stage]').forEach(b=>b.onclick=async()=>{if(!confirm('删除此阶段？有关联数据时会阻止删除。'))return;try{await command('stage-delete',{id:b.dataset.deleteStage})}catch(e){notice(e.message,true)}});click('#visibility',()=>command('visibility',{public:!event.public}))}
function rules(){const d=event.document,r=d.rules.at(-1);$('#content').innerHTML=`<h1>计分规则</h1><div class="rules-workspace"><section class="card rules-editor"><h2>编辑规则</h2><div id="rule-library" class="rules-library">正在读取规则库…</div><form id="rule-form"><label>版本名称<input name="name" value="${esc(r.name)}" required></label><div class="rules-points"><label>起始点（点）<input name="start" type="number" step="100" value="${r.start}" required></label><label>返点（点）<input name="return" type="number" step="100" value="${r.return}" aria-describedby="rule-return-hint" required><small id="rule-return-hint" class="rules-return-hint">结算基准，不额外发放点数。</small></label></div><p class="rules-formula">最终 PT =（终局点数 − 返点）÷ 1,000 ＋ 名次加分</p><fieldset class="rules-bonuses"><legend>名次最终加分（PT）</legend><div>${r.bonuses.map((n,i)=>`<label>${i+1}位<input name="bonus${i}" type="number" step="0.1" value="${pt(n)}" required></label>`).join('')}</div></fieldset><div class="rules-savebar"><div><button class="secondary" type="button" id="save-rule-library">另存为模板</button><button type="submit">保存为本赛事新版本</button></div></div></form></section><section class="card rules-versions" aria-label="规则版本"><div class="rules-version-heading"><h2>规则版本</h2><small>共 ${d.rules.length} 个版本</small></div><div class="rules-version-list" tabindex="0" aria-label="规则版本列表"><table class="rules-comparison"><thead><tr><th>版本 / 名称</th><th>起始 / 返点</th><th>1位</th><th>2位</th><th>3位</th><th>4位</th><th>操作</th></tr></thead><tbody>${[...d.rules].reverse().map((version,i)=>`<tr class="${i===0?'rules-latest-row':''}"><td><span class="tag">V${version.version}</span><strong>${esc(version.name)}</strong>${i===0?'<small>最新</small>':''}</td><td><span>${version.start.toLocaleString()}</span><span>${version.return.toLocaleString()}</span></td>${version.bonuses.map(n=>`<td class="rules-score">${n>0?'+':''}${pt(n)}</td>`).join('')}<td>${can('rule-delete')?`<button class="danger" type="button" aria-label="删除版本 V${version.version}" data-delete-rule="${esc(version.id)}">删除</button>`:'—'}</td></tr>`).join('')}</tbody></table></div></section></div>`;form('rule-form',f=>command('rule',{reason:f.get('reason')||'',name:f.get('name'),start:Number(f.get('start')),return:Number(f.get('return')),bonuses:[0,1,2,3].map(i=>Math.round(Number(f.get('bonus'+i))*10))}));loadRuleLibrary();document.querySelectorAll('[data-delete-rule]').forEach(b=>b.onclick=async()=>{if(!confirm('删除此规则版本？已被对局引用的规则不能删除。'))return;try{await command('rule-delete',{id:b.dataset.deleteRule})}catch(e){notice(e.message,true)}});click('#save-rule-library',async()=>{const el=$('#rule-form');if(!el.reportValidity())return;const f=new FormData(el);await api('/api/rule-templates/',{name:f.get('name'),start:Number(f.get('start')),return:Number(f.get('return')),bonuses:[0,1,2,3].map(i=>Math.round(Number(f.get('bonus'+i))*10))});await loadRuleLibrary();notice('方案已保存到规则库，当前赛事规则未自动改变')})}
let scheduleFilter={date:"",query:"",state:"all"};
function legacySchedule(){if(opened){matchDetail();return}const d=event.document;$('#content').innerHTML=`<h1>赛程战果</h1><div class="card"><h2>安排对局</h2><form id="match-form"><div class="grid"><label>阶段<select name="stageId">${options(d.stages.filter(s=>!s.locked))}</select></label><label>日期<input type="date" name="date" required></label><label>桌号<select name="number" id="table-number">${Array.from({length:26},(_,i)=>`<option value="${i+1}">${esc(tableName(i+1))}</option>`).join('')}</select></label><label>时间<input name="time" id="table-time" type="time" value="19:30" required></label></div><div class="four">${['东','南','西','北'].map((n,i)=>`<label>${n} ${event.kind==='team'?'队伍':'选手'}<select name="seat${i}"><option value="">请选择</option>${options(event.kind==='team'?d.teams.filter(t=>t.active):d.players.filter(p=>p.active&&!p.nonPlayingCoach))}</select></label>`).join('')}</div><label>解说员<input placeholder="选填，例如：张三，李四（多位用逗号分隔）" name="commentators" maxlength="1200"></label><button class="secondary">安排赛程</button> <button class="primary" type="button" id="create-and-score">新建对局并录分</button></form></div><label>查看<select id="match-state"><option value="all">全部赛程与战果</option><option value="draft">待赛 / 未完成</option><option value="published">已完赛战果</option><option value="cancelled">已取消</option></select></label><div class="manage-matchdays"></div>`;setupScheduleToolbar();if(!can('match'))$('#match-form').closest('.card').remove();bindQualificationChoices();bindStageTables();form('match-form',f=>command('match',{stageId:f.get('stageId'),date:f.get('date'),time:f.get('time'),number:Number(f.get('number')),commentators:String(f.get('commentators')||'').split(/[,，]/).map(x=>x.trim()).filter(Boolean),seats:[0,1,2,3].map(i=>event.kind==='team'?{teamId:f.get('seat'+i),playerId:null}:{teamId:null,playerId:f.get('seat'+i)})}));click('#create-and-score',async()=>{const formEl=$('#match-form');if(!formEl.reportValidity())return;const f=new FormData(formEl);await command('match',{stageId:f.get('stageId'),date:f.get('date'),time:f.get('time'),number:Number(f.get('number')),commentators:String(f.get('commentators')||'').split(/[,，]/).map(x=>x.trim()).filter(Boolean),seats:[0,1,2,3].map(i=>event.kind==='team'?{teamId:f.get('seat'+i),playerId:null}:{teamId:null,playerId:f.get('seat'+i)})});opened=event.document.matches.at(-1).id;render()});bindResourceLinks();document.querySelectorAll('[data-random-seats]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await command('random-seats',{id:b.dataset.randomSeats});notice('座位已随机并保存')}catch(e){notice(e.message,true);b.disabled=false}});document.querySelectorAll('[data-match]').forEach(b=>b.onclick=()=>{opened=b.dataset.match;render()})}

$('#events').onchange=async()=>{if(!await settingsCanLeave()||!await workspaceCanLeave()||!await resourceCanLeave()){$('#events').value=event?.id||'';return}resourceUI.eventId=null;scheduleFilter={date:'',query:'',state:'all'};document.querySelectorAll('dialog[open]').forEach(d=>d.close());opened=null;preview=null;load($('#events').value).catch(e=>notice(e.message,true))};$('#new-event').onclick=async()=>{try{const r=await api('/api/rule-templates/');let host=$('#creation-rule');if(!host){host=document.createElement('label');host.id='creation-rule';$('#event-form').prepend(host)}host.innerHTML='计分规则<select name="ruleTemplateId">'+options(r.templates)+'</select>';openCreationDialog()}catch(e){notice(e.message,true)}};$('#close-create').onclick=()=>$('#create-event').close();form('event-form',async f=>{const e=await api('/api/events/',{...Object.fromEntries(f),isTest:f.has('isTest')});$('#create-event').close();page='overview';await load(e.id);notice('已创建草稿赛事')});load().catch(e=>notice(e.message,true));


async function loadRuleLibrary(){const eventId=event?.id;try{const r=await api('/api/rule-templates/');if(!$('#rule-library')||event?.id!==eventId||page!=='rules')return;$('#rule-library').innerHTML=`<form id="select-rule-template"><label for="rules-template-choice">规则库</label><select id="rules-template-choice" name="templateId" required aria-label="选择规则方案"><option value="">选择规则方案</option>${options(r.templates)}</select><button ${r.templates.length&&can('rule-select')?'':'disabled'}>应用</button></form>`;form('select-rule-template',f=>command('rule-select',{templateId:f.get('templateId')}))}catch(e){notice(e.message,true)}}

form('brand-form',uploadVenueLogo);

function openResources(id){workspaceUI.returnContext={eventId:event.id,page,opened,scroll:window.scrollY};resourceMatchId=id;resourceUI.date=event.document.matches.find(m=>m.id===id)?.date||'';resourceUI.closed=false;page='resources';opened=null;render()}
function bindResourceLinks(){document.querySelectorAll('[data-resource-match]').forEach(button=>button.onclick=()=>openResources(button.dataset.resourceMatch))}

function refreshEventBrand(){const img=document.querySelector('header strong img');if(img)img.src=event?'/brand/events/'+event.id+'/logo?v='+event.revision+'&t='+Date.now():'/brand/logo'}
function eventBrandPanel(){
 if(!can('event-logo'))return;
 const panel=document.createElement('details');panel.className='card';panel.innerHTML=`<summary>赛事 Logo</summary><p>未单独设置时，使用所属场馆的 Logo。</p><form id="event-logo-form"><div class="event-logo-preview"><img src="/brand/events/${event.id}/logo?v=${event.revision}" width="72" height="72" alt="当前赛事Logo"><span>${event.document.eventLogo?'使用独立赛事 Logo':'使用场馆 Logo'}</span>${accountAdmin?'<button type="button" class="secondary" id="change-venue-logo">更换场馆 Logo</button>':''}</div><label>PNG / JPEG / WebP，最多5MB<input type="file" name="image" accept="image/png,image/jpeg,image/webp" required></label><button>保存赛事 Logo</button>${event.document.eventLogo?'<button type="button" class="secondary" id="reset-event-logo">恢复使用场馆 Logo</button>':''}</form>`;$('#content').append(panel);
 const save=async body=>{const id=event.id;body.set('revision',event.revision);const csrf=document.cookie.split('; ').find(x=>x.startsWith((window.HQL_BRAND?.csrfCookie||'csrftoken')+'='))?.split('=')[1];const response=await fetch('/api/events/'+id+'/logo/',{method:'POST',headers:{'X-CSRFToken':csrf},body});const result=await response.json();if(!response.ok)throw Error(result.error||'保存失败');await load(id);notice(body.get('remove')==='1'?'已恢复使用场馆 Logo':'赛事 Logo 已更新')};
 click('#change-venue-logo',openVenueLogo);
 form('event-logo-form',save);click('#reset-event-logo',()=>{const body=new FormData();body.set('remove','1');return save(body)});
}

function matchdayLivePanel(){
 if(!can('matchday-live'))return;
 const days=[...new Set(event.document.matches.map(m=>m.date))].sort();if(!days.length)return;
 const today=scheduleToday(),selected=days.includes(today)?today:days.find(d=>d>today)||days.at(-1);
 const panel=document.createElement('section');panel.className='card table-live-settings';panel.innerHTML=`<h2>桌次直播</h2><form id="matchday-live-form"><div class="grid"><label>比赛日<select name="date">${days.map(d=>`<option value="${esc(d)}" ${d===selected?'selected':''}>${esc(d)}</option>`).join('')}</select></label><label>桌次<select name="table"></select></label><label>B站直播间<input name="url" type="url" placeholder="https://live.bilibili.com/1750978495"></label></div><small>留空保存可移除直播入口</small><div class="actions"><button type="submit">保存直播</button></div></form>`;
 $('#content').querySelector('h1').after(panel);
 const f=panel.querySelector('form'),fill=()=>f.elements.url.value=event.document.tableLive?.[f.elements.date.value]?.[f.elements.table.value]||'';
 const tables=()=>{const rows=[...new Set(event.document.matches.filter(m=>m.date===f.elements.date.value).map(m=>String(m.number)))].sort((a,b)=>Number(a)-Number(b));f.elements.table.innerHTML=rows.map(n=>`<option value="${esc(n)}">${esc(tableName(n))}</option>`).join('');fill()};tables();let acceptedDate=f.elements.date.value,acceptedTable=f.elements.table.value;
 const selectContext=(dateChanged)=>{const date=f.elements.date.value,table=f.elements.table.value,dirty=f.elements.url.value!==(event.document.tableLive?.[acceptedDate]?.[acceptedTable]||'');const apply=()=>{f.elements.date.value=date;if(dateChanged)tables();else{f.elements.table.value=table;fill()}acceptedDate=f.elements.date.value;acceptedTable=f.elements.table.value};if(dirty){f.elements.date.value=acceptedDate;f.elements.table.value=acceptedTable;inlineDiscard(f,apply)}else apply()};f.elements.date.onchange=()=>selectContext(true);f.elements.table.onchange=()=>selectContext(false);form('matchday-live-form',values=>command('matchday-live',Object.fromEntries(values)));
}

function managementMatchDays(d){
 const today=scheduleToday(),groups={};
 [...d.matches].sort((a,b)=>Number(b.date===today)-Number(a.date===today)||b.date.localeCompare(a.date)||a.time.localeCompare(b.time)||a.number-b.number).forEach(m=>(groups[m.date]??=[]).push(m));
 return `<div class="manage-matchdays">${Object.entries(groups).map(([date,rows])=>`<section class="manage-matchday ${date===today?'is-today':''}"><div class="manage-day-heading"><h2>${esc(date)}${date===today?'<span class="schedule-today-badge">今日</span>':''}</h2><span>${rows.length} 场对局 · ${rows.filter(m=>m.state==='published').length} 场完赛</span><a href="/manage/posters/?${esc(new URLSearchParams({event:event.id,date,type:'daily'}).toString())}">导出当日战报</a></div><div class="manage-day-matches">${rows.map(m=>`<article class="manage-fixture" data-state="${esc(m.state)}"><div class="manage-fixture-time"><strong>${esc(m.time)}</strong><span>${esc(tableName(m.number))} · ${esc(d.stages.find(s=>s.id===m.stageId)?.name||'')}${m.pairingRound?` · 第${m.pairingRound}轮`:''}</span><small class="fixture-state state-${esc(m.state)}">${{draft:'待赛 / 未完成',published:'已完赛',cancelled:'已取消'}[m.state]||'待赛'}</small></div><div class="manage-fixture-seats">${m.seats.map((seat,i)=>`<div><span class="manage-wind">${'东南西北'[i]}</span><strong>${esc(event.kind==='team'?team(seat.teamId):player(seat.playerId))}</strong>${event.kind==='team'&&seat.playerId?`<small>${esc(player(seat.playerId))}</small>`:''}</div>`).join('')}</div><div class="manage-fixture-actions"><a href="/manage/posters/?${esc(new URLSearchParams({event:event.id,date:m.date,match:m.id,type:'lineup'}).toString())}">出战海报</a><button class="${m.state==='published'||m.readOnly?'secondary':'primary'}" data-match="${esc(m.id)}">${m.readOnly||m.state==='published'?'查看战果':'录入战果'}</button><button class="secondary" data-resource-match="${esc(m.id)}">补充资料</button>${can('random-seats')&&m.state==='draft'&&!m.seats.some(s=>'score' in s)&&!d.stages.find(s=>s.id===m.stageId)?.locked&&m.seatDraw?.mode!=='fixed'&&new Date(m.date+'T'+m.time+':00+08:00')>new Date()?`<button class="secondary" data-random-seats="${esc(m.id)}">随机座位</button>`:''}</div></article>`).join('')}</div></section>`).join('')||'<div class="card">暂无赛程</div>'}</div>`;
}

function setupScheduleToolbar(){
 const state=$('#match-state'),label=state.closest('label');
 const toolbar=document.createElement('div');toolbar.className='schedule-toolbar';
 const days=[...new Set(event.document.matches.map(m=>m.date))].sort();
 toolbar.innerHTML=`<label class="schedule-search">搜索<input type="search" id="schedule-query" placeholder="搜索队伍、选手" value="${esc(scheduleFilter.query)}"></label><label>比赛日<select id="schedule-day"><option value="">全部比赛日</option>${days.map(d=>`<option value="${esc(d)}">${esc(d)}</option>`).join('')}</select></label>`;
 label.before(toolbar);toolbar.append(label);
 const reset=document.createElement('button');reset.type='button';reset.textContent='重置';toolbar.append(reset);
 const day=toolbar.querySelector('#schedule-day'),query=toolbar.querySelector('#schedule-query');
 day.value=days.includes(scheduleFilter.date)?scheduleFilter.date:'';state.value=scheduleFilter.state;
 const apply=()=>{
  scheduleFilter={...scheduleFilter,date:day.value,query:query.value,state:state.value};
  let count=0;
  document.querySelectorAll('.manage-matchday').forEach(group=>{
   const date=group.querySelector('h2').textContent.trim().slice(0,10);
   group.querySelectorAll('.manage-fixture').forEach(row=>{row.hidden=Boolean((day.value&&date!==day.value)||(state.value!=='all'&&row.dataset.state!==state.value)||!row.querySelector('.manage-fixture-seats').textContent.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase()));if(!row.hidden)count++});
   group.hidden=![...group.querySelectorAll('.manage-fixture')].some(row=>!row.hidden);
  });
  let empty=$('#schedule-empty');if(!empty){empty=document.createElement('p');empty.id='schedule-empty';empty.className='card';empty.textContent='没有符合条件的对局';toolbar.after(empty)}empty.hidden=count>0;
 };
 day.onchange=state.onchange=apply;query.oninput=apply;reset.onclick=()=>{day.value='';state.value='all';query.value='';apply()};apply();
}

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
 const csrf=document.cookie.split('; ').find(x=>x.startsWith((window.HQL_BRAND?.csrfCookie||'csrftoken')+'='))?.split('=')[1];
 const response=await fetch('/api/brand/logo/',{method:'POST',headers:{'X-CSRFToken':csrf||''},body});
 if(response.status===401)throw Error('登录已过期，请重新登录');
 const result=await response.json();if(!response.ok)throw Error(result.error||'上传失败');
 const stamp=Date.now();
 document.querySelectorAll('img[src^="/brand/logo"]').forEach(img=>img.src='/brand/logo?t='+stamp);
 if(event&&!event.document.eventLogo)document.querySelectorAll('.event-logo-preview img').forEach(img=>img.src='/brand/events/'+event.id+'/logo?v='+event.revision+'&t='+stamp);
 notice('场馆 Logo 已更新');
}
function openVenueLogo(){
 if(!accountAdmin)return;
 const panel=document.querySelector('.overview-default-logo');
 if(panel){panel._returnPanel=document.querySelector('#event-logo-form')?.closest('details');openOperationDrawer(panel,'场馆设置',{restoreHidden:true});}
}
