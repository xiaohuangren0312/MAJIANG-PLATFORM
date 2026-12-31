const {byId:$,esc,fmt,cl,pct}=window.HqlUI;
const fixed=n=>n==null?'—':n.toFixed(2);
let data,tournament,route,params;
function latestTournament(items){return items.find(x=>x.id===data.defaultEventId)}
function seasonRoute(current){return ({player:'players',team:'teams',result:'results'})[current]||(['home','schedule','results','teams','players'].includes(current)?current:'home')}
const navs={home:'赛事首页',schedule:'赛程',results:'赛果',teams:'队伍榜',players:'个人榜'};
const player=id=>tournament.players.find(p=>p.id===id),team=id=>tournament.teams.find(t=>t.id===id),stageName=id=>tournament.stages.find(s=>s.id===id)?.name||'全部阶段';
function href(page,extra={}){const query=new URLSearchParams({event:tournament.id,...extra});return '#'+page+'?'+query.toString()}
function resultLink(id){
 const extra={id};
 if(route==='results'){
  const list=new URLSearchParams(params);
  list.delete('focus');list.delete('event');
  extra.list=list.toString();
 }
 return href('result',extra);
}
function navigate(page,extra={}){location.hash=href(page,extra)}
const opts=(items,selected)=>items.map(x=>`<option value="${esc(x.id)}" ${x.id===selected?'selected':''}>${esc(x.name)}</option>`).join('');
const empty=message=>`<div class="empty">${message}</div>`;
const title=(name,desc)=>`<div class="page-title"><div class="eyebrow">${esc(window.HQL_BRAND?.english||'')} / ${tournament.type==='team'?'TEAM LEAGUE':'INDIVIDUAL CHAMPIONSHIP'}</div><h1>${name}</h1><p>${desc}</p></div>`;
const stage=params=>params.get('stage')||'all';
function getStats(kind,whichStage='all',metric='raw'){return tournament.statistics[whichStage]?.[metric]?.[kind]||[]}
function sortedResults(){return [...tournament.results].sort((a,b)=>b.date.localeCompare(a.date)||(b.time||'').localeCompare(a.time||'')||b.number-a.number)}
function teamMark(id){const x=team(id);return x?.imageUrl?`<img class="team-mark" src="${esc(x.imageUrl)}" alt="${esc(x.name)}" style="object-fit:contain">`:x?`<span class="team-mark team-feather" style="--team:${esc(x.color)}" role="img" aria-label="${esc(x.name)}默认队标"><svg viewBox="0 0 48 56" aria-hidden="true"><path d="M7 49C7 30 20 22 34 10C38 7 40 3 40 1C47 17 39 26 24 31C15 34 10 40 7 49Z"/><path d="M10 51C14 36 28 35 39 27C39 39 28 42 20 45C16 47 12 49 10 51Z"/><path d="M15 53C20 46 31 46 36 41C34 50 25 53 15 53Z"/></svg></span>`:''}
function avatar(id){return `<img class="avatar" src="${esc(player(id)?.imageUrl||'/assets/player-default.png')}" alt="${esc(player(id)?.name||'选手')}头像" style="${player(id)?.imageUrl?'object-fit:contain;border-radius:0;background:transparent':'object-fit:cover'}">`}
function coachLabel(t){return t?.coach?`教练：${esc(t.coach.name)}${t.coach.playing===false?' · 全职教练':''}`:''}
function trendControl(kind,id,stage){const line=scoreTimeline(tournament,kind,id,stage),last=kind==='team'?line.find(point=>point.date===latestCompletedMatchDay(tournament,stage)):line.at(-1),value=last?.delta;if(last&&!last.played)return '<span class="trend-bye" title="轮空">—</span>';return `<span style="color:${value>0?'#ba3c30':value<0?'#26745a':'inherit'}">${!last?'—':value==null?'未知':value>0?'▲ '+fmt(value):value<0?'▼ '+fmt(value):'— 0.0'}</span>`}
function openScoreTrend(kind,id,stage,metric=params.get('metric')||'raw'){
 if(kind==='team')return openTeamTrend(stage,metric);
 document.getElementById('score-trend-dialog')?.remove();const dialog=document.createElement('dialog');dialog.id='score-trend-dialog';dialog.style.cssText='width:min(960px,94vw);max-height:90vh;overflow:auto;border:1px solid #ded8cc;border-radius:12px;background:#f7f4ed;padding:24px';
 const series=scoreSeries(tournament,kind,id,stage,metric),points=[{label:series.competitive?'阶段带入':'起点',date:'—',delta:0,total:series.carry,start:true},...series.points];
 const values=points.map(p=>p.total).filter(v=>v!=null),min=Math.min(0,...values),max=Math.max(1,...values),w=Math.max(600,points.length*64),x=i=>32+i*(w-64)/Math.max(1,points.length-1),y=v=>180-(v-min)/(max-min)*150;
 dialog.innerHTML=`<button id="close-score-trend" style="float:right">关闭</button><h2>${esc(kind==='team'?team(id)?.name:player(id)?.name)} · 积分走势</h2><label>积分口径<select id="trend-metric"><option value="raw" ${!series.competitive?'selected':''}>已记录净分累计</option>${stage!=='all'?`<option value="competitive" ${series.competitive?'selected':''}>阶段竞技分（含带入）</option>`:''}</select></label><p>${series.competitive?`从阶段带入 ${fmt(series.carry)} PT 开始累计；`:'从零累计，不含阶段带入；'}团队优先采用比赛日汇总，横轴等宽。缺失记录不猜填。</p>${series.difference?`<p role="status" style="color:#a12d23">当前可还原终点 ${fmt(series.total)} PT，与榜单 ${fmt(series.expected)} PT 相差 ${fmt(series.difference)} PT。差额的发生时间未确定，未将差额摊入走势图。</p>`:series.total==null?'<p role="status">部分积分未知。</p>':''}<div style="overflow-x:auto"><svg width="${w}" height="230" role="img" aria-label="积分走势图">${points.map((p,i)=>`${p.total==null?'':`${i&&points[i-1].total!=null?`<line x1="${x(i-1)}" y1="${y(points[i-1].total)}" x2="${x(i)}" y2="${y(p.total)}" stroke="#ba3c30" stroke-width="2"/>`:''}<circle cx="${x(i)}" cy="${y(p.total)}" r="4" fill="#ba3c30"><title>${esc(p.label)}：${fmt(p.total)} PT</title></circle>`}<text x="${x(i)}" y="208" text-anchor="middle" font-size="10">${esc(p.label.slice(-5))}</text>`).join('')}</svg></div><div class="table-scroll"><table><tr><th>比赛日/半庄</th><th>日期</th><th>变动PT</th><th>累计PT</th><th>状态</th></tr>${points.map(p=>`<tr><td>${esc(p.label)}</td><td>${esc(p.date)}</td><td>${p.start?'—':p.delta==null?'未知':fmt(p.delta)}</td><td>${p.total==null?'未知':fmt(p.total)}</td><td>${p.start?'起始积分':p.played?'已出场':'轮空/无记录'}</td></tr>`).join('')}</table></div>`;
 document.body.append(dialog);document.getElementById('close-score-trend').onclick=()=>dialog.close();document.getElementById('trend-metric').onchange=e=>openScoreTrend(kind,id,stage,e.target.value);dialog.showModal();
}

function rankChangeLabel(value){if(!value)return '未知';const n=value.change;return `<span title="${esc(value.label)}：${value.before} → ${value.after}" style="color:${n>0?'#ba3c30':n<0?'#26745a':'inherit'}">${n>0?'▲ '+n:n<0?'▼ '+Math.abs(n):'—'}</span>`}
// Import only the requested page. Late imports must not replace newer navigation.
const pageModules = new Map([
 ['teams','board'], ['players','board'],
 ['team','profile'], ['player','profile'],
 ['schedule','calendar'], ['results','calendar'], ['result','result']
]);
const loadedPages = new Map();
let activePage, renderSequence=0;

// Restore shared controls before removing a page, including failed lazy loads.
function unmountPage(){
 window.HqlVenue.unmount();
 activePage?.dispose?.();
 activePage=null;
 const label=document.querySelector('.context-bar label');
 const selector=$('event-select');
 if(!label.contains(selector))label.append(selector);
 document.body.classList.remove('compact-event-page');
 $('content').classList.remove('has-profile');
}

function renderNavigation(){
 const banner=$('event-banner');if(banner){banner.hidden=false;const match=tournament.name.match(/^(.*?)(S\d+)$/i);$('event-banner-name').innerHTML=match?`${esc(match[1].trim())} <span>${esc(match[2])}</span>`:esc(tournament.name);$('event-banner-subtitle').textContent=tournament.type==='team'?(window.HQL_BRAND?.english||'')+' · TEAM LEAGUE':(window.HQL_BRAND?.english||'')+' · INDIVIDUAL CHAMPIONSHIP'}
 const brandImage=document.querySelector('.brand img');if(brandImage){brandImage.onload=()=>brandImage.closest('.brand').classList.toggle('brand-wide',brandImage.naturalWidth/brandImage.naturalHeight>1.6);brandImage.src=tournament.logoUrl||'/brand/logo';brandImage.alt=tournament.name+' Logo'}
 const active=route==='result'?'results':route==='team'?'teams':route==='player'?'players':route;
 ['desktop-nav','mobile-nav'].forEach(id=>$(id).innerHTML=Object.entries(navs).filter(([key])=>key!=='teams'||tournament.type==='team').map(([key,label])=>`<a href="${href(key)}" class="${active===key?'active':''}">${label}</a>`).join(''));
 document.querySelector('.brand').href=href('home');$('event-select').innerHTML=opts(data.tournaments,tournament.id);$('context-info').textContent=`${tournament.season} 赛季 · ${tournament.type==='team'?'团体赛':'个人赛'} · ${tournament.archived?'已归档':tournament.historical?'历史赛事':'进行中'}`;
 const siteName=document.querySelector('.brand').dataset.siteName;
 document.title=active==='home' && siteName ? siteName : (navs[active]||'赛事详情')+' · '+(siteName||window.HQL_BRAND?.name||'赛事');
 document.body.dataset.publicPage=route;
}

function mountEventSelector(){
 if(['schedule','results','teams','players'].includes(route)){
  const heading=$('content').querySelector('.schedule-heading,.page-title');
  if(heading){
   document.body.classList.add('compact-event-page');
   heading.classList.add('compact-event-heading');
   const selector=$('event-select');
   selector.title=tournament.name;
   heading.append(selector);
  }
 }
}

function restoreViewport(savedScroll){
 const target=route==='results'&&params.get('focus')&&Array.from(document.querySelectorAll('[data-result-card]')).find(card=>card.dataset.resultCard===params.get('focus'));
 if(savedScroll)window.scrollTo(savedScroll.x,savedScroll.y);
 else if(target){target.scrollIntoView({block:'center'});target.tabIndex=-1;target.focus({preventScroll:true});params.delete('focus');history.replaceState(history.state,'',href('results',Object.fromEntries(params)))}
 else window.scrollTo(0,0);
}

function showPageError(error){
 console.error('Cannot load spectator page',error);
 unmountPage();
 $('content').removeAttribute('aria-busy');
 $('content').innerHTML=empty('页面加载失败，请刷新重试。');
}

async function render(options={}){
 const sequence=++renderSequence;
 const hash=location.hash;
 const key=pageModules.get(hash.slice(1).split('?')[0]);
 let page=loadedPages.get(key);
 if(key && !page){
  $('content').setAttribute('aria-busy','true');
  try{
   page=await import('/assets/view-'+key+'.js?v=venue1');
   loadedPages.set(key,page);
  }catch(error){
   if(sequence!==renderSequence || hash!==location.hash)return;
   showPageError(error);
   return;
  }
 }
 if(sequence!==renderSequence || hash!==location.hash)return;
 $('content').removeAttribute('aria-busy');
 unmountPage();
 activePage=page;
 const savedScroll=options.preserveScroll?{x:window.scrollX,y:window.scrollY}:null;
 const [name,query]=hash.slice(1).split('?');
 route=name||'home';
 params=new URLSearchParams(query);
 tournament=data.tournaments.find(t=>t.id===params.get('event'))||latestTournament(data.tournaments);
 if(!tournament){$('content').innerHTML=empty('暂无进行中的公开赛事')+data.tournaments.map(t=>`<a class="card" href="#home?event=${encodeURIComponent(t.id)}">${esc(t.name)}</a>`).join('');return}
 renderNavigation();
 if(route==='home')home();
 else if(page)page.renderPage();
 else $('content').innerHTML=title('未找到页面','请使用顶部导航浏览赛事。');
 if(tournament.archived){const f=tournament.finalStandings;$('content').insertAdjacentHTML('afterbegin',`<section class="card archive-summary"><h2>比赛已归档 · ${esc(f.stageName)}最终排名</h2><div class="final-standings">${f.rows.map(r=>`<div><span>${r.rank} · ${esc(r.name)}</span><strong>${fmt(r.total)} PT</strong></div>`).join('')}</div></section>`)}
 if(window.renderHighlights)window.renderHighlights();
 compactFilters();
 page?.prepare?.();
 decorateRankingRice();
 page?.enhance?.();
 bindFixtureCards();
 alignSchedulePreview();
 mountEventSelector();
 window.refineTeamUpgrade?.();
 if(route==='player')showPlayerAnalysis();
 if(route==='teams')showMeetings();
 window.HqlVenue.mount(route);
 restoreViewport(savedScroll);
}
$('event-select').onchange=e=>location.hash='#'+seasonRoute(route)+'?event='+encodeURIComponent(e.target.value);
window.addEventListener('hashchange',()=>{if(data&&!window.HQL_LAYOUT_PREVIEW)render().catch(showPageError)});
// Revalidate cached public data; never overlap refreshes or redraw an open dialog.
let publicRefreshBusy=false, pendingPublicData=null;
if(!window.HQL_LAYOUT_PREVIEW)setInterval(()=>refreshPublicData(false),30000);
function refreshNotice(message,error=false){
 let notice=$('public-refresh-status');if(!notice){notice=document.createElement('div');notice.id='public-refresh-status';notice.className='public-refresh-status';notice.setAttribute('role','status');document.body.append(notice)}
 notice.replaceChildren(document.createTextNode(message));notice.classList.toggle('is-error',error);
 if(error){const retry=document.createElement('button');retry.type='button';retry.textContent='重试';retry.onclick=()=>refreshPublicData(true);notice.append(retry)}
 clearTimeout(refreshNotice.timer);if(!error)refreshNotice.timer=setTimeout(()=>notice.remove(),3500);
}
async function refreshPublicData(manual=false){
 if(window.HQL_LAYOUT_PREVIEW||publicRefreshBusy||!data||window.highlightMediaInUse?.())return;
 if(!manual&&(document.hidden||document.activeElement?.closest('.search-toolbar')||document.querySelector('.search-filter-menu[open],dialog[open]')))return;
 const startedHash=location.hash;
 publicRefreshBusy=true;
 const button=document.querySelector('[aria-label="刷新数据"]');if(button){button.disabled=true;button.setAttribute('aria-busy','true')}
 if(manual)refreshNotice('正在更新，当前内容仍可查看');
 try{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);let response;try{response=await fetch('/data.json',{cache:'no-cache',signal:controller.signal})}finally{clearTimeout(timeout)}if(!response.ok)throw Error('refresh');
  const next=await response.json();if(!Array.isArray(next.tournaments))throw Error('invalid data');
  const changed=JSON.stringify(data.tournaments)!==JSON.stringify(next.tournaments);
  if(changed)pendingPublicData=next;
  const editing=window.highlightMediaInUse?.()||document.querySelector('.search-filter-menu[open],dialog[open]')||document.activeElement?.matches('.search-toolbar input');
  if(pendingPublicData&&!editing&&location.hash===startedHash){
   const scroll={x:window.scrollX,y:window.scrollY};const expanded=!!document.querySelector('.ranking-expanded'),tab=document.querySelector('.profile-tabs [aria-selected="true"]')?.dataset.profileTab;
   data=pendingPublicData;pendingPublicData=null;await render({preserveScroll:true});
   if(expanded)document.querySelector('.ranking-detail-toggle')?.click();
   if(tab)document.querySelector(`[data-profile-tab="${tab}"]`)?.click();
   window.scrollTo(scroll.x,scroll.y);
  }
  if(manual)refreshNotice(pendingPublicData?'数据已获取，结束当前操作后更新':'已更新 · 刚刚');
 }catch(_){if(manual)refreshNotice('更新失败，已保留当前内容',true)}
 finally{publicRefreshBusy=false;if(button){button.disabled=false;button.removeAttribute('aria-busy')}}
}
document.addEventListener('DOMContentLoaded',async()=>{
 try{
  window.HqlVenue.refresh();
  const response=await fetch('/data.json');
  if(!response.ok)throw Error('无法获取公开赛事');
  data=await response.json();
  if(window.HQL_LAYOUT_PREVIEW){window.HqlVenue.ready();return}
  if(!data.tournaments.length){$('content').innerHTML=empty('暂无公开赛事。');return}
  await render();
 }catch(error){
  console.error('Public page render failed',error);
  $('content').innerHTML=empty('赛事数据暂时无法加载。请刷新页面重试。');
 }
},{once:true});
