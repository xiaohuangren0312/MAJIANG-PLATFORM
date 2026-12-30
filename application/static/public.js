function matchdayLive(m){const live=m.live;return live?`<a class="matchday-live ${live.status==='live'?'is-live':''}" href="${esc(live.url)}" target="_blank" rel="noopener noreferrer" aria-label="进入B站直播间"><i aria-hidden="true"></i>${live.status==='live'?'LIVE':live.status==='offline'?'未开播':'状态未知'}</a>`:''}
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n===null?'未记录':(n>0?'+':'')+(n/10).toFixed(1),cl=n=>n>=0?'positive':'negative',pct=n=>n===null?'—':(n*100).toFixed(1)+'%',fixed=n=>n===null?'—':n.toFixed(2);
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
function resultReturn(match){
 const saved=new URLSearchParams(params.get('list')||'');
 const extra={month:match.date.slice(0,7),focus:match.id};
 for(const key of ['month','stage','team','from','to','search','yakuman','penalty']){
  if(saved.has(key))extra[key]=saved.get(key);
 }
 return href('results',extra);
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
const resultScoreViews=new Map();
function resultCard(m){
 const winds='东南西北',known=m.seats.length===4&&new Set(m.seats.map(s=>s.wind)).size===4&&m.seats.every(s=>winds.includes(s.wind||'?')),seats=[...m.seats];if(known)seats.sort((a,b)=>winds.indexOf(a.wind)-winds.indexOf(b.wind));
 const raw=resultScoreViews.get(tournament.id+':'+m.id)===true;
 const icon=k=>k==='videos'?'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3Z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6Z M14 3v5h5 M9 12h7 M9 16h7"/></svg>';
 return `<article class="card match-card" data-result-card="${esc(m.id)}"><div class="match-meta"><span>${esc(m.date)} · ${esc(stageName(m.stageId))}${m.table?` · ${esc(tableName(m.table))}`:''}</span><span class="badge">已完赛</span></div><div class="result-score-heading">${known?'':'<small>座次未知</small>'}<div class="result-mode" aria-label="得分展示方式"><button type="button" data-score-mode="points" aria-pressed="${!raw}">积分 PT</button><button type="button" data-score-mode="raw" aria-pressed="${raw}">终局点数</button></div></div>${seats.map(s=>`<div class="scoreline"><span class="identity"><span class="team-dot" style="--team:${esc(team(s.teamId)?.color||'#698667')}"></span><span class="result-person"><span class="result-player">${esc(player(s.playerId)?.name||'选手未记录')} ${s.bond?'· 羁绊':''}</span>${tournament.type==='team'?`<small class="result-team">${esc(team(s.teamId)?.name||'队伍待核对')}</small>`:''}</span><small>${s.rank==null?'顺位未记录':(s.tied?'并列':'')+s.rank+'位'}</small></span><button type="button" class="result-score-toggle num ${cl(raw?s.score:s.points)}" data-result-score="${esc(m.id)}" aria-label="${raw?'终局点数，点击切换得点':'得点，点击切换终局点数'}" title="点击切换得点 / 终局点数">${raw?(s.score==null?'未记录':s.score.toLocaleString()):fmt(s.points)}</button>${s.wind?`<span class="seat-wind result-seat">${esc(s.wind)}</span>`:''}</div>`).join('')}<div class="result-card-tags">${m.yakuman.length?'<span class="badge gold">役满 '+m.yakuman.length+'</span>':''}${m.penalties.length?'<span class="badge red">含积分调整</span>':''}</div><footer class="result-card-footer"><div class="result-media">${[['videos','视频'],['records','牌谱']].flatMap(([k,label])=>(m.resources?.[k]||[]).map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="${label}${x.title?'：'+esc(x.title):''}" title="${label}${x.title?'：'+esc(x.title):''}">${icon(k)}</a>`)).join('')}</div><a class="result-detail-link" href="${resultLink(m.id)}">查看详情</a></footer></article>`;
}
function bindResultCards(){document.querySelectorAll('[data-result-card]').forEach(card=>{
 card.tabIndex=0;card.setAttribute('aria-label','点击卡片切换得点 PT / 终局点数');
 const toggle=(mode)=>{const m=tournament.results.find(x=>x.id===card.dataset.resultCard);if(!m)return;const key=tournament.id+':'+m.id;resultScoreViews.set(key,mode===undefined?!resultScoreViews.get(key):mode);const holder=document.createElement('div');holder.innerHTML=resultCard(m);const next=holder.firstElementChild;card.replaceWith(next);bindResultCards();next.focus({preventScroll:true})};
 card.querySelectorAll('[data-score-mode]').forEach(button=>button.onclick=e=>{e.stopPropagation();toggle(button.dataset.scoreMode==='raw')});
 card.onclick=e=>{if(e.target.closest('a,input,select,textarea')||window.getSelection()?.toString())return;toggle()};
 card.onkeydown=e=>{if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggle()}};
})}


function render(options={}){
 const savedScroll=options.preserveScroll?{x:window.scrollX,y:window.scrollY}:null;
 // Return the shared selector before the current page is replaced.
 const eventLabel=document.querySelector('.context-bar label');
 if(!eventLabel.contains($('event-select')))eventLabel.append($('event-select'));
 document.body.classList.remove('compact-event-page');
 $('content').classList.remove('has-profile');
 const fragment=location.hash.slice(1)||'home',parts=fragment.split('?');route=parts[0];params=new URLSearchParams(parts[1]||'');tournament=data.tournaments.find(t=>t.id===params.get('event'))||latestTournament(data.tournaments);
 if(!tournament){$('content').innerHTML=empty('暂无进行中的公开赛事')+data.tournaments.map(t=>`<a class="card" href="#home?event=${encodeURIComponent(t.id)}">${esc(t.name)}</a>`).join('');return}
 const banner=$('event-banner');if(banner){banner.hidden=false;const match=tournament.name.match(/^(.*?)(S\d+)$/i);$('event-banner-name').innerHTML=match?`${esc(match[1].trim())} <span>${esc(match[2])}</span>`:esc(tournament.name);$('event-banner-subtitle').textContent=tournament.type==='team'?(window.HQL_BRAND?.english||'')+' · TEAM LEAGUE':(window.HQL_BRAND?.english||'')+' · INDIVIDUAL CHAMPIONSHIP'}
 const brandImage=document.querySelector('.brand img');if(brandImage){brandImage.onload=()=>brandImage.closest('.brand').classList.toggle('brand-wide',brandImage.naturalWidth/brandImage.naturalHeight>1.6);brandImage.src=tournament.logoUrl||'/brand/logo';brandImage.alt=tournament.name+' Logo'}
 const active=route==='result'?'results':route==='team'?'teams':route==='player'?'players':route;
 ['desktop-nav','mobile-nav'].forEach(id=>$(id).innerHTML=Object.entries(navs).filter(([key])=>key!=='teams'||tournament.type==='team').map(([key,label])=>`<a href="${href(key)}" class="${active===key?'active':''}">${label}</a>`).join(''));
 document.querySelector('.brand').href=href('home');$('event-select').innerHTML=opts(data.tournaments,tournament.id);$('context-info').textContent=`${tournament.season} 赛季 · ${tournament.type==='team'?'团体赛':'个人赛'} · ${tournament.archived?'已归档':tournament.historical?'历史赛事':'进行中'}`;
 const siteName=document.querySelector('.brand').dataset.siteName;
 document.title=active==='home' && siteName ? siteName : (navs[active]||'赛事详情')+' · '+(siteName||window.HQL_BRAND?.name||'赛事');
 if(route==='home')home();else if(route==='schedule')schedule();else if(route==='results')results();else if(route==='teams'||route==='players')board();else if(route==='result')resultDetail();else if(route==='team'||route==='player')profile();else $('content').innerHTML=title('未找到页面','请使用顶部导航浏览赛事。');
 if(tournament.archived){const f=tournament.finalStandings;$('content').insertAdjacentHTML('afterbegin',`<section class="card archive-summary"><h2>比赛已归档 · ${esc(f.stageName)}最终排名</h2><div class="final-standings">${f.rows.map(r=>`<div><span>${r.rank} · ${esc(r.name)}</span><strong>${fmt(r.total)} PT</strong></div>`).join('')}</div></section>`)}
 if(window.renderHighlights)window.renderHighlights();
 compactFilters();refinePublicLayout();refineProfile();if(typeof refineViewerDesign==='function')refineViewerDesign();bindFixtureCards();alignSchedulePreview();bindResultCards();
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
 window.refineTeamUpgrade?.();
 if(route==='player')showPlayerAnalysis();
 if(route==='teams')showMeetings();
 const target=route==='results'&&params.get('focus')&&Array.from(document.querySelectorAll('[data-result-card]')).find(card=>card.dataset.resultCard===params.get('focus'));
 if(savedScroll)window.scrollTo(savedScroll.x,savedScroll.y);
 else if(target){target.scrollIntoView({block:'center'});target.tabIndex=-1;target.focus({preventScroll:true});params.delete('focus');history.replaceState(history.state,'',href('results',Object.fromEntries(params)))}
 else window.scrollTo(0,0);
}
$('event-select').onchange=e=>location.hash='#'+seasonRoute(route)+'?event='+encodeURIComponent(e.target.value);
function home(){if(tournament.historical){historyHome();return}const t=tournament,latest=sortedResults().slice(0,4),kind=t.type==='team'?'team':'player',standings=(kind==='team'?teamBoardContext(t).rows:getStats(kind).filter(r=>r.games>0)).map((r,i,a)=>({...r,rank:a.findIndex(x=>x.total===r.total)+1})),leader=getStats('player').filter(r=>r.games>0)[0];
 $('content').innerHTML=`${homeNextMatchDay()}<section><div class="section-head"><div><div class="eyebrow">LATEST RESULTS</div><h2>最近赛果</h2></div><a href="${href('results')}">最新赛果 →</a></div><div class="match-grid">${latest.map(resultCard).join('')||empty('赛果发布后，将在这里与你见面。')}</div></section><div class="home-columns"><section><div class="section-head"><div><div class="eyebrow">RANKING</div><h2>${t.type==='team'?(teamBoardContext(t).finished?'最终排名':'实时排行'):'个人积分榜'}</h2></div><a href="${href(t.type==='team'?'teams':'players')}">完整排名 →</a></div><div class="card">${standings.slice(0,4).map((r,i)=>`<a class="rank-row" href="${href(kind==='team'?'team':'player',{id:r.id})}"><span class="identity"><span class="rank ${i===0?'first':''}">${r.rank}</span>${kind==='team'?teamMark(r.id):avatar(r.id)}<span><strong>${esc(r.name)}</strong><small style="display:block;font-size:10px">${r.games} 场 · ${kind==='team'?esc(stageName(teamBoardContext(t).stage)):'原始累计'}</small></span></span><strong class="num ${cl(r.total)}" style="font-size:23px">${fmt(r.total)}</strong></a>`).join('')}</div></section><section><div class="section-head"><div><div class="eyebrow">PLAYER SPOTLIGHT</div><h2>选手聚焦</h2></div><a href="${href('players')}">所有选手 →</a></div>${leader?`<a class="spotlight" style="display:block" href="${href('player',{id:leader.id})}"><div class="eyebrow">当前个人积分领先</div><div class="identity" style="margin-top:10px">${avatar(leader.id)}<h3>${esc(leader.name)}</h3></div><p>${t.type==='team'?esc(team(player(leader.id).teamId)?.name||'参赛选手'):'个人参赛'} · ${leader.games} 场 · 平均顺位 ${fixed(leader.avgRank)}</p><div class="number">${fmt(leader.total)} <small style="font-size:12px">pt</small></div></a>`:empty('等待首场成绩')}</section></div>`;
}
function stages(){if(route==='teams'||route==='players'){const selected=(!params.get('stage')||params.get('stage')==='all')?'live':params.get('stage');return `<div class="stage-nav">${[{id:'live',name:'实时排行'},...tournament.stages].map(s=>`<button data-stage="${s.id}" class="${selected===s.id?'active':''}">${esc(s.name)}</button>`).join('')}</div>`}return `<div class="stage-nav">${[{id:'all',name:'全部阶段'},...tournament.stages].map(s=>`<button data-stage="${s.id}" class="${stage(params)===s.id?'active':''}">${esc(s.name)}</button>`).join('')}</div>`}
function bindStages(){document.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{const q=Object.fromEntries(params);q.stage=b.dataset.stage;if(route==='teams'||route==='players')q.metric='competitive';navigate(route,q)})}
function queryFilters(forResults){return `<div class="filters"><label>阶段<select id="filter-stage">${opts([{id:"all",name:"全部阶段"},...tournament.stages],stage(params))}</select></label>${tournament.type==="team"?`<label>队伍<select id="team">${opts([{id:"",name:"全部队伍"},...tournament.teams],params.get("team")||"")}</select></label>`:""}<label>开始日期<input id="from" type="date" value="${esc(params.get('from')||'')}"></label><label>结束日期<input id="to" type="date" value="${esc(params.get('to')||'')}"></label><label>选手 / 队伍<input id="search" placeholder="搜索名字" value="${esc(params.get('search')||'')}"></label>${forResults?`<label class="checkbox"><input type="checkbox" id="yakuman-only" ${params.get('yakuman')==='yes'?'checked':''}>仅看役满</label><label class="checkbox"><input type="checkbox" id="penalty-only" ${params.get('penalty')==='yes'?'checked':''}>含积分调整</label>`:`<label>赛程状态<select id="state">${opts([{id:'all',name:'全部'},{id:'scheduled',name:'待开始'},{id:'completed',name:'已完赛'}],params.get('state')||'all')}</select></label>`}<button class="button filter-icon-button" id="apply" title="筛选" aria-label="筛选"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8z"/></svg><span class="filter-action-label">筛选</span></button><button class="button filter-icon-button" style="background:#e8eedf;color:var(--green)" id="reset" title="重置" aria-label="重置"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10a9 9 0 1 1 2.5 8M3 4v6h6"/></svg><span class="filter-action-label">重置</span></button></div><p id="filter-message" class="note" role="status"></p>`}
function bindQuery(forResults){
 $('apply').onclick=()=>{if($('from').value&&$('to').value&&$('from').value>$('to').value){$('filter-message').textContent='开始日期不能晚于结束日期';return}navigate(route,{...(params.get('month')?{month:params.get('month')}:{}),stage:$('filter-stage').value,team:$('team')?.value||'',from:$('from').value,to:$('to').value,search:$('search').value.trim(),...(forResults?{yakuman:$('yakuman-only').checked?'yes':'',penalty:$('penalty-only').checked?'yes':''}:{state:$('state').value})})};$('reset').onclick=()=>navigate(route);bindStages()}
const searchWords=value=>String(value||'').trim().split(/\s+/).filter(Boolean);
function matchesQuery(m,seats){const names=searchWords(params.get('search'));return (stage(params)==='all'||m.stageId===stage(params))&&(!params.get('from')||m.date>=params.get('from'))&&(!params.get('to')||m.date<=params.get('to'))&&(!params.get('team')||seats.some(s=>s.teamId===params.get('team')))&&names.every(name=>seats.some(s=>(player(s.playerId)?.name||'').toLowerCase().includes(name.toLowerCase())||(team(s.teamId)?.name||'').toLowerCase().includes(name.toLowerCase())))}
function results(){
 const filtered=sortedResults().filter(m=>matchesQuery(m,m.seats)&&(params.get('yakuman')!=='yes'||m.yakuman.length)&&(params.get('penalty')!=='yes'||m.penalties.length));
 const months=[...new Set(filtered.map(m=>m.date.slice(0,7)))].sort(),chosen=params.get('month'),month=chosen==='all'?'all':months.includes(chosen)?chosen:months.at(-1)||'',index=months.indexOf(month),rows=filtered.filter(m=>month==='all'||m.date.startsWith(month));
 $('content').innerHTML=title('赛果','')+`<div class="schedule-tools">${stages()}<div class="schedule-month"><button id="result-month-prev" aria-label="上一个有赛果的月份" ${index<=0?'disabled':''}>‹</button><select id="result-month" aria-label="赛果月份" ${!months.length?'disabled':''}>${months.map(x=>`<option value="${x}" ${x===month?'selected':''}>${x.slice(0,4)}年${Number(x.slice(5))}月</option>`).join('')}<option value="all" ${month==='all'?'selected':''}>全部月份</option></select><button id="result-month-next" aria-label="下一个有赛果的月份" ${index<0||index>=months.length-1?'disabled':''}>›</button></div></div>`+queryFilters(true)+`<div class="match-grid results-grid">${rows.map(resultCard).join('')}</div>`+(!rows.length?empty('没有符合条件的赛果，试试调整筛选。'):'');bindQuery(true);
 addFilterFeedback(rows.length,'场已发布对局');const move=month=>navigate('results',{...Object.fromEntries(params),month});$('result-month').onchange=e=>move(e.target.value);$('result-month-prev').onclick=()=>move(months[index-1]);$('result-month-next').onclick=()=>move(months[index+1]);
}

function scheduleSeats(m){return m.players.map(p=>({...p,playerId:(p.lineupPublished===true||m.lineupPublished===true||!!m.resultId)?p.playerId:null}))}
const fixtureViews=new Map();
function fixtureView(m,home=false){return fixtureViews.get(tournament.id+':'+m.id)||'team'}
function scheduleLineup(m,home=false){
 const seats=scheduleSeats(m),known=m.seatOrderKnown!==false&&seats.length===4&&new Set(seats.map(p=>p.wind)).size===4&&seats.every(p=>'东南西北'.includes(p.wind||'?')),personal=tournament.type!=='team'||fixtureView(m,home)==='player';
 if(known)seats.sort((a,b)=>'东南西北'.indexOf(a.wind)-'东南西北'.indexOf(b.wind));
 return `${known?'<div class="schedule-seat-order"><span class="seat-order-desktop">座次：东 · 南 · 西 · 北</span><span class="seat-order-mobile">座次：上排东、南 · 下排西、北</span></div>':''}<div class="schedule-lineup">${seats.map(p=>{const name=p.playerId?player(p.playerId)?.name||'未知':m.state==='completed'?'选手未记录':p.lineupAssigned?'已指定':p.lineupAssigned===false?'待指定':'待公布';return `<div class="schedule-slot"><div class="schedule-contender">${personal?(p.playerId?avatar(p.playerId):'<span class="avatar" aria-hidden="true">?</span>'):teamMark(p.teamId)}<div><strong>${esc(personal?name:team(p.teamId)?.name||'队伍待核对')}</strong></div></div></div>`}).join('')}</div>`;
}
function bindFixtureCards(){
 if(tournament.type!=='team')return;
 document.querySelectorAll('[data-fixture-id]').forEach(card=>{const m=tournament.schedule.find(x=>x.id===card.dataset.fixtureId);if(!m)return;
 card.tabIndex=0;card.setAttribute('aria-label',`${m.date} ${m.time} ${tableName(m.table)}，按回车切换队伍或选手`);
 const toggle=()=>{const key=tournament.id+':'+m.id;fixtureViews.set(key,fixtureView(m,card.classList.contains('home-fixture'))==='player'?'team':'player');card.querySelector('.schedule-seat-order')?.remove();card.querySelector('.schedule-lineup').outerHTML=scheduleLineup(m,card.classList.contains('home-fixture'));card.dataset.view=fixtureViews.get(key);const button=card.querySelector('.fixture-view-toggle');if(button)button.textContent=card.dataset.view==='player'?'查看队伍':'查看选手';document.querySelectorAll('.fixture-switch button').forEach(b=>b.setAttribute('aria-pressed','false'))};
 const viewButton=document.createElement('button');viewButton.type='button';viewButton.className='fixture-view-toggle';viewButton.textContent=fixtureView(m,card.classList.contains('home-fixture'))==='player'?'查看队伍':'查看选手';viewButton.onclick=()=>toggle();(card.querySelector('.schedule-time')||card.querySelector('.home-fixture-head')).append(viewButton);
 card.onclick=e=>{if(e.target.closest('a,button,input,select,textarea')||window.getSelection()?.toString())return;toggle()};
 card.onkeydown=e=>{if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggle()}};
 });
}

function schedule(){
 const rows=tournament.schedule.filter(m=>matchesQuery(m,scheduleSeats(m))&&(!params.get('state')||params.get('state')==='all'||m.state===params.get('state'))).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
 const months=[...new Set(rows.map(m=>m.date.slice(0,7)))],today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}),chosen=params.get('month'),month=months.includes(chosen)?chosen:(rows.find(m=>m.date>=today&&m.state==='scheduled')?.date||rows.at(-1)?.date||'').slice(0,7),index=months.indexOf(month),groups={};
 rows.filter(m=>m.date.startsWith(month)).forEach(m=>(groups[m.date]??=[]).push(m));
 const orderedGroups=Object.entries(groups);
 const dayPanel=(date,ms)=>{
  if(tournament.type!=='team')return '';
  const stages=[...new Set(ms.map(m=>m.stageId))];
  return stages.map(stage=>matchDaySummary(tournament,stage,date,stages.length>1)).join('');
 };
 $('content').innerHTML=`<div class="schedule-heading"><h1>赛程</h1></div><div class="schedule-tools">${stages()}<div class="schedule-month"><button id="month-prev" aria-label="上一个有赛程的月份" ${index<=0?'disabled':''}>‹</button><select id="schedule-month" aria-label="赛程月份">${months.map(x=>`<option value="${x}" ${x===month?'selected':''}>${x.slice(0,4)}年${Number(x.slice(5))}月</option>`).join('')}</select><button id="month-next" aria-label="下一个有赛程的月份" ${index>=months.length-1?'disabled':''}>›</button></div><button class="schedule-filter-toggle filter-icon-button" id="toggle-schedule-filters" aria-expanded="false" title="筛选" aria-label="筛选"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8z"/></svg></button></div><div id="schedule-filter-panel" hidden>${queryFilters(false)}</div>`+orderedGroups.map(([date,ms])=>`<section class="schedule-group refined-schedule"><h2>${esc(date.slice(5).replace('-','.'))} <small>周${'日一二三四五六'[new Date(date+'T12:00:00+08:00').getUTCDay()]} · ${ms.length} 场对局</small></h2>${dayPanel(date,ms)}<div class="card">${ms.map(m=>{
 const seats=scheduleSeats(m),known=m.seatOrderKnown!==false&&seats.length===4&&new Set(seats.map(p=>p.wind)).size===4&&seats.every(p=>'东南西北'.includes(p.wind||'?'));if(known)seats.sort((a,b)=>'东南西北'.indexOf(a.wind)-'东南西北'.indexOf(b.wind));
 return `<div class="schedule-row" data-fixture-id="${esc(m.id)}"><div class="schedule-time">${esc(m.time)}</div><div class="schedule-main"><h3>${esc(stageName(m.stageId))} · ${esc(tableName(m.table))}${m.pairingRound?` · 第 ${m.pairingRound} 轮`:''} <span class="badge">${m.state==='completed'?'已完赛':m.state==='cancelled'?'已取消':m.lineupPublished?'出战已公布':'待开始'}</span></h3>${scheduleLineup(m)}${m.resources?.commentators?.length?`<p class="note">解说：${esc(m.resources.commentators.join('、'))}</p>`:''}</div><div class="schedule-actions">${m.resultId?`<a class="schedule-result-link" href="${href('result',{id:m.resultId})}">查看赛果</a>`:m.state==='completed'?'<small>仅当日合计</small>':matchdayLive(m)}${[['videos','比赛回放'],['records','牌谱']].flatMap(([k,label])=>(m.resources?.[k]||[]).map(r=>`<a class="schedule-resource" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${label}${r.title?' · '+esc(r.title):''}</a>`)).join('')}</div></div>`}).join('')}</div></section>`).join('')+(!rows.length?empty('暂无符合条件的赛程。'):'');
 addFilterFeedback(rows.filter(m=>m.date.startsWith(month)).length,'场对局');bindQuery(false);const move=i=>navigate('schedule',{...Object.fromEntries(params),month:months[i]});$('month-prev').onclick=()=>move(index-1);$('month-next').onclick=()=>move(index+1);$('schedule-month').onchange=e=>navigate('schedule',{...Object.fromEntries(params),month:e.target.value});$('toggle-schedule-filters').onclick=()=>{const panel=$('schedule-filter-panel');panel.hidden=!panel.hidden;$('toggle-schedule-filters').setAttribute('aria-expanded',String(!panel.hidden))};if(['from','to','search','state'].some(k=>params.get(k))){$('schedule-filter-panel').hidden=false;$('toggle-schedule-filters').setAttribute('aria-expanded','true')}
}

function stageBanner(progress){
 if(!progress)return '';
 const {name,played,total,ended,gap,leaders}=progress;
 const status=ended?'已结束':played?'进行中':'未开始';
 const note=total?'已赛 '+played+' / '+total+' 半庄':'赛程待公布';
 let detail='';
 if(ended&&leaders.length){
  const label=leaders.length>1?'并列第一':'TOP';
  detail=`<div class="stage-leaders"><small>${label}</small><strong>${leaders.map(esc).join('、')}</strong></div>`;
 }else if(gap!==null){
  detail=gap===0?'并列第一':'榜首领先第二名<br><em>'+(gap/10).toFixed(1)+'</em> PT';
 }
 return `<div class="stage-progress"><div class="stage-info"><div><b>${esc(name)}</b><small>${status}</small></div>${note}</div>${ended?detail:detail?'<div class="stage-gap">'+detail+'</div>':''}</div>`;
}
function highlightTeamName(name,words){
 const lower=name.toLowerCase(),hits=new Set();
 for(const term of words){
  const word=term.toLowerCase();
  for(let i=lower.indexOf(word);i!==-1;i=lower.indexOf(word,i+word.length)){
   for(let k=i;k<i+word.length;k++)hits.add(k);
  }
 }
 let html='';
 for(let i=0;i<name.length;i++){
  if(hits.has(i)&&!hits.has(i-1))html+='<mark>';
  html+=esc(name[i]);
  if(hits.has(i)&&!hits.has(i+1))html+='</mark>';
 }
 return html;
}
function stoppedTeamCard(r,words){
 return `<article class="stopped-card">
  <div class="stopped-top">${teamMark(r.id)}<span>${highlightTeamName(r.name,words)}</span><small>已止步</small></div>
  <div class="stopped-meta"><span>赛季排名<b>第 ${r.displayRank} 名</b></span><span>止步阶段<b>${esc(r.stageName)}</b></span><span>结算积分 PT<b class="${cl(r.total)}">${fmt(r.total)}</b></span></div>
  <div class="stopped-links"><a href="${href('teams',{stage:r.stageId})}">查看${esc(r.stageName)}榜单</a><a href="${href('team',{id:r.id,stage:r.stageId})}">队伍详情 →</a></div>
 </article>`;
}
function board(){const kind=route==='teams'?'team':'player';if(kind==='team'&&tournament.type!=='team'){$('content').innerHTML=title('个人赛事','本赛事以个人参赛，请查看个人榜。')+`<a class="button" href="${href('players')}">前往个人榜</a>`;return}
 const teamContext=kind==='team'?teamBoardContext(tournament,params.get('stage')||'live',params.get('metric')):null;
 const playerStages=tournament.stages.map(s=>s.id),playerLive=!params.get('stage')||['all','live'].includes(params.get('stage')),playerCurrent=playerStages.includes(tournament.currentStage)?tournament.currentStage:[...playerStages].reverse().find(id=>(tournament.statistics[id]?.competitive?.player||[]).length)||playerStages[0];
 const metric='competitive',selected=teamContext?.stage||(playerLive?playerCurrent:stage(params)),sort=params.get('sort')||'total',min=Number(params.get('min')??(kind==='player'?1:0)),search=params.get('search')||'';
 const stats=[...getStats(kind,selected,metric)].filter(r=>r.games>=min);stats.sort((a,b)=>{const av=a[sort],bv=b[sort];if(av===null&&bv!==null)return 1;if(bv===null&&av!==null)return -1;return (sort==='avgRank'?1:-1)*((av??0)-(bv??0))||a.name.localeCompare(b.name)});stats.forEach((r,i)=>{r.displayRank=i&&r[sort]===stats[i-1][sort]?stats[i-1].displayRank:i+1;r.gap=i?stats[i-1].total-r.total:0});
 const rankChanges=rankMovements(tournament,kind,selected,stats);
 const qualification=qualificationMap(tournament,kind,selected);
 const qualificationBadge=r=>qualification?.special&&qualification.rows[r.id]?.qualified?'<small class="badge">已晋级</small>':qualification?.rows[r.id]?.pending?'<small class="badge" style="display:block;width:max-content;margin-top:4px">待出场</small>':'';
 // Always use the complete stage, including ties, before search or team filters.
 const field=qualification?[...getStats(kind,selected,'competitive')].sort((a,b)=>b.total-a.total):[];
 const line=field[qualification?.count-1];
 const hasLine=!!line&&!qualification.special&&qualification.count<field.length&&sort==='total'&&
  field.slice(0,qualification.count).every(r=>qualification.rows[r.id]?.qualified)&&Number.isFinite(line.total);
 const atLine=r=>hasLine&&r.total===line.total;
 const qualifyClass=r=>hasLine&&qualification.rows[r.id]?.qualified?(atLine(r)?'in-range at-cut':'in-range'):'';
 const qualificationBoundary=(r,i)=>hasLine&&!search&&!params.get('team')&&min<=1&&i>0&&atLine(rows[i-1])&&r.total<line.total?
  `<tr class="qualification-divider"><td colspan="${kind==='team'?10:15}"><span>前 ${qualification.count} 名晋级</span>　<b>晋级线 ${fmt(line.total)} PT</b></td></tr>`:'';
 const aboveCut=r=>hasLine&&r.games>0&&r.total>line.total;
 const gapText=r=>!r.games?'—':atLine(r)?'压线':fmt(r.total-line.total);
 const words=searchWords(search);
 const searching=teamContext?.live&&words.length>0;
 const matchesName=r=>words.every(word=>r.name.toLowerCase().includes(word.toLowerCase()));
 const stopped=searching?teamContext.eliminated.filter(matchesName):[];
 const summary=qualification?.special?`<div class="cut-summary"><span>已晋级 ${qualification.count} ${kind==='team'?'队':'人'}<small>按结算名单</small></span></div>`:hasLine?`<div class="cut-summary"><span>晋级线 · 前 ${qualification.count} 名　<b>${fmt(line.total)} PT</b><small>${qualification.confirmed?'已确认晋级':'同分并列'}</small></span>${kind==='team'?'<button type="button" id="gap-mode" aria-label="切换分差参照" aria-pressed="true">距晋级线 ⇄</button>':''}</div>`:'';
 const rows=stats.filter(r=>matchesName(r)&&(!params.get('team')||(player(r.id)?.bondStages?.[selected]||player(r.id)?.teamId)===params.get('team')));
 $('content').innerHTML=title(kind==='team'?(teamContext.live?(teamContext.finished?'最终排名':'实时排行'):metric==='raw'?'队伍累计得分':'阶段实时排行'):(playerLive?(tournament.archived||tournament.historical?'个人最终排名':'个人实时排行'):'阶段个人榜'),kind==='team'?(metric==='competitive'?`${stageName(selected)}`: '未经阶段折算的净得分累计，仅作统计。'):`${stageName(selected)} · 阶段竞技分`)+stages()+`<div class="filters">${kind==='player'?`<label>排名指标<select id="sort">${opts([{id:'total',name:'总积分'},{id:'best',name:'最高终局点数'},{id:'avgRank',name:'平均顺位'},{id:'topRate',name:'头名率'},{id:'topTwo',name:'连对率'},{id:'avoidLast',name:'避四率'}],sort)}</select></label><label>至少出场<input id="min" type="number" min="0" step="1" value="${Number.isFinite(min)?min:1}"></label>${tournament.type==='team'?`<label>当前所属队伍<select id="team">${opts([{id:'',name:'全部队伍'},...tournament.teams],params.get('team')||'')}</select></label>`:''}`:''}<label>名称搜索<input id="search" placeholder="选手或队伍名" value="${esc(search)}"></label><button class="button filter-icon-button" id="apply" title="筛选" aria-label="筛选"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8z"/></svg><span class="filter-action-label">筛选</span></button><button class="button filter-icon-button" style="background:#e8eedf;color:var(--green)" id="reset" title="重置" aria-label="重置"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10a9 9 0 1 1 2.5 8M3 4v6h6"/></svg><span class="filter-action-label">重置</span></button></div>${searching?'<div class="search-count"><b>全部阶段</b><span>找到 '+(rows.length+stopped.length)+' 支队伍</span></div>'+(rows.length?summary:''):stageBanner(teamContext&&stageProgress(tournament,selected))+summary}<p class="note">${!searching&&qualification&&!qualification.special&&!hasLine?`晋级线：前 ${qualification.count} 名（同分并列）`:''}</p><p class="note" id="filter-message" role="status"></p>`;
 if(metric==='competitive'&&selected==='all')$('content').insertAdjacentHTML('beforeend',empty('请选择一个阶段查看竞技分；全赛事请使用原始累计。'));
 else if(!rows.length){if(!stopped.length)$('content').insertAdjacentHTML('beforeend',empty('暂无符合条件的排名数据。'))}
 else if(kind==='team')$('content').insertAdjacentHTML('beforeend',`<div class="section-head"><h2>队伍积分</h2><button class="button" id="all-team-trend">▥ 全部队伍积分走势</button></div><div class="leader-banner"><div><small>TEAM RANKING / 当前领先</small><h2>${esc(stats[0].name)}</h2></div><strong class="${cl(stats[0].total)}">${fmt(stats[0].total)} <small style="font-size:12px">pt</small></strong></div><div class="card table-scroll"><table><thead><tr><th>排名 / 队伍</th><th>积分</th><th>名次变化</th><th>最近比赛日变动</th><th id="gap-label">${hasLine?'距晋级线':'距前一名'}</th><th>距榜首</th><th>本阶段半庄<br><small>已完成 / 总数</small></th><th>罚分</th><th>带入</th></tr></thead><tbody>${rows.map((r,i)=>`${qualificationBoundary(r,i)}<tr class="${qualifyClass(r)}"><td><a class="identity" href="${href('team',{id:r.id,stage:selected})}"><span class="rank">${r.displayRank}</span>${teamMark(r.id)}<strong>${esc(r.name)} ${r.bond?'<span class="badge">羁绊</span>':''}${qualificationBadge(r)}${team(r.id)?.coach?'<small style="display:block;font-weight:normal">'+coachLabel(team(r.id))+'</small>':''}</strong></a></td><td class="num points-large ${cl(r.total)}">${fmt(r.total)}</td><td>${rankChangeLabel(rankChanges[r.id])}</td><td>${trendControl('team',r.id,selected)}</td><td class="rank-gap${aboveCut(r)?' positive':''}">${hasLine?gapText(r):r.displayRank===1?'—':(r.gap/10).toFixed(1)}</td><td>${((stats[0].total-r.total)/10).toFixed(1)}</td><td>${r.games} / ${tournament.schedule.filter(m=>(selected==='all'||m.stageId===selected)&&m.state!=='cancelled'&&m.players.some(p=>p.teamId===r.id)).length}</td><td>${fmt(r.penalty)}</td><td>${fmt(r.carry)}</td></tr>`).join('')}</tbody></table></div>`);
 else{const display=r=>sort==='total'?fmt(r.total):sort==='best'?(r.best===null?'—':r.best.toLocaleString()+' 点'):sort==='avgRank'?fixed(r.avgRank):pct(r[sort]);$('content').insertAdjacentHTML('beforeend',`<a class="leader-banner player-mobile-leader" href="${href('player',{id:rows[0].id,stage:selected})}"><div><small>PLAYER RANKING / 当前领先</small><div class="identity">${avatar(rows[0].id)}<h2>${esc(rows[0].name)}</h2></div></div><strong class="${sort==='total'?cl(rows[0].total):''}">${display(rows[0])}${sort==='total'?'<small style="font-size:12px"> PT</small>':''}</strong></a><div class="player-top">${rows.slice(0,3).map(r=>`<a class="card" href="${href('player',{id:r.id,stage:selected})}"><div class="eyebrow">RANK ${r.displayRank}</div><div class="identity">${avatar(r.id)}<h3>${esc(r.name)}</h3></div><small>${r.games} 场 · ${esc(team(player(r.id).teamId)?.name||'队伍待核对')}</small><strong class="${sort==='total'?cl(r.total):''}">${display(r)}</strong></a>`).join('')}</div><div class="card table-scroll"><table><thead><tr><th>排名 / 选手</th><th>积分</th><th>积分名次变化</th><th>上次半庄变动</th><th>带入</th><th>本阶段得分</th><th>场数</th><th title="依次为一、二、三、四位次数">顺位数</th><th>平均顺位</th><th>头名率</th><th>连对率</th><th>避四率</th><th>最高点数</th><th>役满</th></tr></thead><tbody>${rows.map((r,i)=>`${qualificationBoundary(r,i)}<tr class="${qualifyClass(r)}"><td><a href="${href('player',{id:r.id,stage:selected})}" class="identity"><span class="rank">${r.displayRank}</span>${avatar(r.id)}<strong>${esc(r.name)} ${r.bond?'<span class="badge">羁绊</span>':''}${qualificationBadge(r)}<small class="ranking-team">${esc(team(player(r.id)?.bondStages?.[selected]||player(r.id)?.teamId)?.name||'')}</small></strong></a></td><td class="num ${cl(r.total)}">${fmt(r.total)}</td><td>${rankChangeLabel(rankChanges[r.id])}</td><td>${trendControl('player',r.id,selected)}</td><td>${fmt(r.carry??0)}</td><td class="${cl(r.total-(r.carry??0))}">${fmt(r.total-(r.carry??0))}</td><td>${r.games}</td><td class="placement-counts" data-column="placements" title="依次为一、二、三、四位次数">${r.places.map(n=>Number.isInteger(n)?n:n.toFixed(2)).join('-')}</td><td>${fixed(r.avgRank)}</td><td>${pct(r.topRate)}</td><td>${pct(r.topTwo)}</td><td>${pct(r.avoidLast)}</td><td>${r.best===null?'—':r.best.toLocaleString()}</td><td>${r.yakuman===null?'未采集':r.yakuman}</td></tr>`).join('')}</tbody></table></div>`)}
 const toggle=$('gap-mode');
 if(toggle&&rows.length){
  toggle.onclick=()=>{
   const cut=toggle.getAttribute('aria-pressed')!=='true';
   const label=cut?'距晋级线':'距前一名';
   toggle.setAttribute('aria-pressed',String(cut));
   toggle.textContent=label+' ⇄';
   $('gap-label').textContent=label;
   document.querySelectorAll('#content .ranking-table td.rank-gap').forEach((cell,i)=>{
    const r=rows[i];
    cell.classList.toggle('positive',cut&&aboveCut(r));
    cell.dataset.label=label;
    cell.textContent=cut?gapText(r):r.displayRank===1?'—':(r.gap/10).toFixed(1);
   });
  };
 }else toggle?.remove();
 if(stopped.length)$('content').insertAdjacentHTML('beforeend',`<div class="stopped-grid">${stopped.map(r=>stoppedTeamCard(r,words)).join('')}</div>`);
 if(!searching&&teamContext?.live&&teamContext.eliminated.length)$('content').insertAdjacentHTML('beforeend',`<section class="card table-scroll" style="padding:18px" id="eliminated-teams"><h2>已止步队伍</h2><table><thead><tr><th scope="col">排名</th><th scope="col">队伍</th><th scope="col">止步阶段</th><th scope="col">阶段结算积分</th></tr></thead><tbody>${teamContext.eliminated.map(r=>`<tr><td>${r.displayRank}</td><td>${esc(r.name)}</td><td>${esc(r.stageName)}</td><td class="${cl(r.total)}">${fmt(r.total)}</td></tr>`).join('')}</tbody></table></section>`);
 document.querySelectorAll('[data-trend-id]').forEach(b=>b.onclick=()=>openScoreTrend(b.dataset.trendKind,b.dataset.trendId,selected));
 if($('all-team-trend'))$('all-team-trend').onclick=()=>openTeamTrend(selected,metric);
 $('apply').onclick=()=>{const n=Number($('min')?.value||0);if(!Number.isInteger(n)||n<0){$('filter-message').textContent='最少场数应为非负整数';return}navigate(route,{stage:(teamContext?.live||(kind==='player'&&playerLive))?'live':selected,metric:'competitive',sort:$('sort')?.value||'total',min:n,search:$('search').value.trim(),team:$('team')?.value||''})};$('reset').onclick=()=>navigate(route);bindStages();
}
function mobileResultRows(seats){
 return '<section class="mobile-six score-summary"><header><span>顺位 / 选手</span><span>个人净分 · PT</span></header>'+seats.map(s=>`<article><a class="identity" href="${href('player',{id:s.playerId})}"><span class="rank">${s.rank===null?'—':(s.tied?'=':'')+s.rank}</span>${avatar(s.playerId)}<div><strong>${esc(player(s.playerId)?.name||"选手未记录")}${s.bond?'<span class="badge">羁绊</span>':''}</strong><small>${esc(team(s.teamId)?.name||'队伍待核对')}</small></div></a><div class="score-figures"><b class="${cl(s.points)}">${s.playerId?fmt(s.points):'未记录'}</b><small>终局 ${s.score==null?'未记录':s.score.toLocaleString()}</small></div></article>`).join('')+'</section><button type="button" class="mobile-six mobile-detail-toggle" aria-expanded="false" aria-controls="result-score-details">计分明细 ▾</button>';
}
document.addEventListener('click',e=>{const b=e.target.closest('.mobile-detail-toggle');if(b)b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'))});
function resultDetail(){const m=tournament.results.find(m=>m.id===params.get('id'));if(!m){$('content').innerHTML=empty('该赛果尚未公开或不存在。');return}const seats=[...m.seats].sort((a,b)=>a.rank-b.rank);$('content').innerHTML=`<a class="back-link" href="${resultReturn(m)}">← 返回赛果</a><div class="result-head"><p>${esc(tournament.name)} / ${esc(m.date)} / 已发布</p><h1>${esc(stageName(m.stageId))} · 对局结果</h1><p>${esc(m.ruleName)} v${m.ruleVersion}</p></div>${mobileResultRows(seats)}<div id="result-score-details" class="card table-scroll"><table><thead><tr><th>顺位 / 选手</th><th>起家座位</th><th>终局点数</th><th>基础积分</th><th>个人罚分</th><th>个人净分</th>${tournament.type==='team'?'<th>队伍贡献</th>':''}</tr></thead><tbody>${seats.map(s=>`<tr><td><a class="identity" href="${href('player',{id:s.playerId})}"><span class="rank">${s.rank===null?'—':(s.tied?'=':'')+s.rank}</span>${avatar(s.playerId)}<div><strong>${esc(player(s.playerId)?.name||"选手未记录")}${s.bond?'<span class="badge">羁绊</span>':''}</strong><small>${esc(team(s.teamId)?.name||'队伍待核对')}</small></div></a></td><td><span class="seat-wind">${esc(s.wind||"未知")}</span></td><td>${s.score===null?"未记录":s.score.toLocaleString()}</td><td>${fmt(s.base)}</td><td class="negative">${fmt(s.penalty)}</td><td class="num points-large ${cl(s.points)}">${s.playerId?fmt(s.points):"未记录"}</td>${tournament.type==='team'?`<td class="num ${cl(s.teamPoints)}">${fmt(s.teamPoints)}</td>`:''}</tr>`).join('')}</tbody></table></div>${m.resources&&(m.resources.commentators?.length||m.resources.videos?.length||m.resources.records?.length)?resultResources(m):""}<div class="result-events"><div class="card event-card"><span class="badge gold">YAKUMAN</span><h3>役满时刻</h3>${m.yakuman.map(y=>`<p><strong>${esc(player(y.playerId)?.name)} · ${esc(y.types.join('＋'))}</strong><br><small>${esc(y.round)} · ${esc(y.method)} · ${y.multiplier} 倍役满 / 1 次</small></p>`).join('')||'<p class="muted">本场未记录役满</p>'}</div><div class="card event-card"><span class="badge red">SCORE ADJUSTMENT</span><h3>公开积分调整</h3>${m.penalties.map(p=>`<p><strong>${esc(player(p.playerId)?.name)} ${fmt(-p.amount)} pt</strong><br><small>${esc(p.explanation)} · ${{personal:'仅个人',team:'仅队伍',both:'个人及队伍'}[p.scope]}</small></p>`).join('')||'<p class="muted">暂无积分调整记录</p>'}</div></div>`}
function trend(history){if(!history.length)return empty('尚无已发布对局');let sum=0;const values=[0,...history.map(v=>sum+=v)],min=Math.min(...values),max=Math.max(...values),range=max-min||1;return `<svg viewBox="0 0 900 160" preserveAspectRatio="none" role="img" aria-label="按时间累计的原始净积分走势"><line x1="0" x2="900" y1="${140-(0-min)/range*120}" y2="${140-(0-min)/range*120}" stroke="#dde4d6"/><polyline fill="none" stroke="currentColor" stroke-width="3" points="${values.map((v,i)=>i/(values.length-1)*900+','+(140-(v-min)/range*120)).join(' ')}"/></svg>`}
function coachLabel(t){return t?.coach?`教练：${esc(t.coach.name)}${t.coach.playing===false?' · 全职教练':''}`:''}
function coachBadge(pid){return tournament.teams.some(t=>t.coach?.playerId===pid)?'<span class="badge">教练</span>':''}
function profile(){const isTeam=route==='team',id=params.get('id'),entity=isTeam?team(id):player(id),whichStage=stage(params);if(!entity){$('content').innerHTML=empty('找不到此公开资料。');return}const r=getStats(isTeam?'team':'player',whichStage,'raw').find(r=>r.id===id);if(!r){$('content').innerHTML=empty('此阶段尚无可展示的资料。');return}const ms=sortedResults().filter(m=>(whichStage==='all'||m.stageId===whichStage)&&m.seats.some(s=>(isTeam?s.teamId:s.playerId)===id));
 $('content').innerHTML=`<a class="back-link" href="${href(isTeam?'teams':'players')}">← 返回${isTeam?'队伍榜':'个人榜'}</a><div class="detail-hero ${isTeam?'team-profile-art':''}">${isTeam?teamMark(id):avatar(id)}<div><div class="eyebrow">${isTeam?'TEAM PROFILE':'PLAYER PROFILE'}</div><h1>${esc(entity.name)}</h1><p>${isTeam?esc(entity.bio||tournament.name):esc(entity.bio)}${isTeam&&entity.coach?'<br>'+coachLabel(entity):''}${!isTeam?coachBadge(id):''}${!isTeam&&entity.teamId?' · 当前 '+esc(team(entity.teamId)?.name):''}</p></div></div>`+stages()+`<div class="metric-grid">${[['原始累计积分',fmt(r.raw)],['已出场',r.games+' 场'],['平均顺位',fixed(r.avgRank)],['役满',r.yakuman===null?'未采集':r.yakuman+' 次'],['头名率',pct(r.topRate)],['连对率',pct(r.topTwo)],['避四率',pct(r.avoidLast)],['最高终局点数',r.best===null?'—':r.best.toLocaleString()]].map(([name,value])=>`<div><span>${name}</span><strong>${value}</strong></div>`).join('')}</div>`;
 if(isTeam){const members={};tournament.players.filter(p=>(p.bondStages?.[whichStage]||p.teamId)===id).forEach(p=>members[p.id]={name:p.name,id:p.id,games:0,points:0});ms.forEach(m=>m.seats.filter(s=>s.teamId===id&&s.playerId).forEach(s=>{const mem=members[s.playerId]??={name:player(s.playerId)?.name,id:s.playerId,games:0,points:0};mem.games++;mem.points+=s.teamPoints}));$('content').insertAdjacentHTML('beforeend',`<div class="section-head"><h2>队伍成员与贡献</h2><p>按当场代表队伍统计</p></div><div class="card">${Object.values(members).sort((a,b)=>b.points-a.points).map(mem=>`<a class="rank-row" href="${href('player',{id:mem.id,stage:whichStage})}"><span class="identity">${avatar(mem.id)}<span><strong>${esc(mem.name)} ${coachBadge(mem.id)}${player(mem.id)?.bondStages?.[whichStage]===id?'<span class="badge">羁绊</span>':''}</strong><small style="display:block;font-size:10px">${mem.games} 场 · ${player(mem.id)?.bondStages?.[whichStage]===id?'本阶段羁绊':player(mem.id)?.teamId===id?'当前成员':'历史成员'}</small></span></span><strong class="num ${cl(mem.points)}">${fmt(mem.points)}</strong></a>`).join('')}</div>`)}
 $('content').insertAdjacentHTML('beforeend',`<div class="section-head"><h2>${isTeam?'队伍积分对比':'赛季走势'}</h2><p>${isTeam?'查看全部队伍的阶段竞技积分':'原始净分累计，不包含压缩带入'}</p></div><div class="card timeline">${isTeam?`<button class="button" id="profile-team-trend">▥ 全部队伍积分走势</button>`:trend(r.history)}</div><div class="section-head"><h2>最近对局</h2><a href="${href('results',{search:entity.name,stage:whichStage})}">全部相关赛果 →</a></div><div class="match-grid">${ms.slice(0,3).map(resultCard).join('')||empty('尚未发布对局')}</div>`);if($('profile-team-trend'))$('profile-team-trend').onclick=()=>openTeamTrend(whichStage==='all'?teamBoardContext(tournament).stage:whichStage,'competitive');bindStages();
}
window.addEventListener('hashchange',()=>{if(data)render()});


function resultResources(m){const r=m.resources||{};return `<div class="card">${r.commentators?.length?`<p>解说：${esc(r.commentators.join('、'))}</p>`:''}${[['videos','观看视频'],['records','查看牌谱']].flatMap(([key,text])=>(r[key]||[]).map(x=>`<a class="button" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${text} · ${esc(x.title)}</a>`)).join(' ')}</div>`}

function tableName(value){const n=/^\d+$/.test(String(value))?Number(value):null;return tournament?.tables?.find(t=>t.number===n)?.name||(displayTable(value)+'桌')}
function displayTable(value){if(!/^\d+$/.test(String(value)))return value;let n=Number(value),out='';while(n>0){out=String.fromCharCode(65+(n-1)%26)+out;n=Math.floor((n-1)/26)}return out}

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

function openTeamTrend(stage,metric='competitive'){
 const context=teamBoardContext(tournament,stage,metric);stage=context.stage;
 document.getElementById('score-trend-dialog')?.remove();
 const colors=['#b83c32','#236aa6','#24816c','#b27a10','#8052aa','#c34886','#16818d','#73533d','#5259ad'];
 const all=context.rows.map((r,i)=>({id:r.id,name:r.name,color:colors[i%colors.length],...scoreSeries(tournament,'team',r.id,stage,'competitive')}));
 const dates=[...new Set(all.flatMap(s=>s.points.map(p=>p.date)))].sort(),labels=['阶段带入',...dates];
 all.forEach(s=>s.points=[{date:'阶段带入',total:s.carry,start:true},...dates.map(date=>s.points.find(p=>p.date===date)||{date,total:null,delta:null,played:false})]);
 const values=all.flatMap(s=>s.points.map(p=>p.total)).filter(Number.isFinite),low=Math.min(0,...values),high=Math.max(1,...values),pad=Math.max((high-low)*.07,10),min=low-pad,max=high+pad;
 let focus=null,zoom=1,selected=labels.length-1;
 const dialog=document.createElement('dialog');dialog.id='score-trend-dialog';dialog.className='team-trend-dialog';
 const discrepancies=all.filter(s=>s.difference||s.total==null);
 dialog.innerHTML=`<header class="trend-header"><div><h2>全部队伍积分走势</h2><p>${esc(stageName(stage))} · 实际带入＋本阶段净得分</p></div><button type="button" id="close-score-trend" aria-label="关闭积分走势图">关闭 ✕</button></header><div class="trend-body"><div class="trend-tools"><div><button type="button" id="trend-fit">重置缩放</button><button type="button" id="trend-out" aria-label="缩小日期间距">－</button><output id="trend-zoom" aria-live="polite">100%</output><button type="button" id="trend-in" aria-label="放大日期间距">＋</button></div><p>点击队名突出曲线 · 图表可左右滑动 · 移动或点击查看当天积分 · 空心点为轮空/无记录</p></div><div class="trend-layout"><div class="trend-main"><div id="trend-chart-scroll" tabindex="0" aria-label="积分走势图，可横向滚动"></div><label class="trend-date-control">查看比赛日 <strong id="trend-date-label"></strong><input id="trend-day" type="range" min="0" max="${dates.length}" value="${selected}" aria-label="选择比赛日"></label></div><aside class="trend-sidebar"><div class="trend-sidebar-head"><h3>队伍 · 当日积分</h3><button type="button" id="trend-show-all">全部突出</button></div><p class="trend-note">点击队伍可突出显示，再点一次恢复全部</p><div id="trend-team-list">${all.map(s=>`<button type="button" class="trend-team" data-team-legend="${esc(s.id)}" aria-pressed="false" style="--line:${s.color}"><span class="trend-team-name"><i></i>${esc(s.name)}</span><span class="trend-team-values"><strong data-total></strong><small data-delta></small></span></button>`).join('')}</div></aside></div>${discrepancies.length?`<details class="trend-details"><summary>${discrepancies.length} 支队伍存在历史差额或未知积分 · 查看说明</summary>${discrepancies.map(s=>`<p>${esc(s.name)}：${s.total==null?'部分积分未知。':`可还原终点 ${fmt(s.total)} PT，与榜单相差 ${fmt(s.difference)} PT（日期未知）。`}</p>`).join('')}</details>`:''}<details class="trend-details"><summary>展开全部队伍比赛日积分表</summary><div class="table-scroll"><table><thead><tr><th>比赛日</th>${all.map(s=>`<th style="color:${s.color}">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${labels.map((date,i)=>`<tr><th>${esc(date)}</th>${all.map(s=>{const p=s.points[i];return `<td>${p.total==null?'未知':fmt(p.total)}<small>${p.start?'阶段带入':!p.played?'轮空/无记录':`当日 ${p.delta==null?'未知':fmt(p.delta)}`}</small></td>`}).join('')}</tr>`).join('')}</tbody></table></div></details></div>`;
 document.body.append(dialog);dialog.showModal();
 const scroll=$('trend-chart-scroll');let width,height,x,y;
 const updateDate=i=>{
  selected=Math.max(0,Math.min(labels.length-1,i));$('trend-day').value=selected;$('trend-date-label').textContent=labels[selected];
  dialog.querySelector('#trend-cursor')?.setAttribute('x1',x(selected));dialog.querySelector('#trend-cursor')?.setAttribute('x2',x(selected));
  all.forEach(s=>{const b=[...dialog.querySelectorAll('[data-team-legend]')].find(b=>b.dataset.teamLegend===s.id),p=s.points[selected];b.querySelector('[data-total]').textContent=p.total==null?'未知':fmt(p.total)+' PT';b.querySelector('[data-delta]').textContent=p.start?'阶段带入':!p.played?'轮空/无记录':`当日 ${p.delta==null?'未知':fmt(p.delta)}`;});
 };
 const highlight=()=>{dialog.querySelectorAll('[data-team-series]').forEach(g=>{const active=!focus||g.dataset.teamSeries===focus;g.style.opacity=active?'1':'.13';g.querySelectorAll('path').forEach(path=>path.setAttribute('stroke-width',focus&&active?'4':'2.5'));});dialog.querySelectorAll('[data-team-legend]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.teamLegend===focus));b.classList.toggle('muted-line',Boolean(focus&&b.dataset.teamLegend!==focus));});if(focus){const g=[...dialog.querySelectorAll('[data-team-series]')].find(g=>g.dataset.teamSeries===focus);g?.parentNode.append(g);}};
 const draw=()=>{
  width=Math.max(scroll.clientWidth,labels.length*32+94)*zoom;height=Math.max(440,Math.min(660,window.innerHeight*.62));const left=72,right=24,top=25,bottom=48;
  x=i=>left+i*(width-left-right)/Math.max(1,dates.length);y=v=>height-bottom-(v-min)/(max-min)*(height-top-bottom);
  const step=Math.max(1,Math.ceil(72/((width-left-right)/Math.max(1,dates.length))));
  scroll.innerHTML=`<svg width="${width}" height="${height}" role="img" aria-label="全部队伍积分对比图"><text x="14" y="18" font-size="13">PT</text>${Array.from({length:8},(_,i)=>{const v=min+(max-min)*i/7;return `<line x1="${left}" x2="${width-right}" y1="${y(v)}" y2="${y(v)}" stroke="#dcd6cb"/><text x="${left-10}" y="${y(v)+5}" text-anchor="end" font-size="13">${(v/10).toFixed(0)}</text>`}).join('')}<line x1="${left}" x2="${width-right}" y1="${y(0)}" y2="${y(0)}" stroke="#8d8678" stroke-width="1.5"/>${labels.map((date,i)=>i%step===0||i===labels.length-1?`<text x="${x(i)}" y="${height-17}" text-anchor="middle" font-size="13">${esc(i?date.slice(5):'带入')}</text>`:'').join('')}<line id="trend-cursor" x1="${x(selected)}" x2="${x(selected)}" y1="${top}" y2="${height-bottom}" stroke="#8a8071" stroke-dasharray="4 5"/>${all.map(s=>{let path='';s.points.forEach((p,i)=>{if(p.total!=null)path+=`${i&&s.points[i-1].total!=null?'L':'M'}${x(i)},${y(p.total)} `;});return `<g data-team-series="${esc(s.id)}"><path d="${path}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round"/>${s.points.map((p,i)=>p.total==null?'':`<circle cx="${x(i)}" cy="${y(p.total)}" r="3.2" fill="${p.start||p.played?s.color:'#f7f4ed'}" stroke="${s.color}" stroke-width="1.7"><title>${esc(s.name)} · ${esc(labels[i])}：${fmt(p.total)} PT${!p.start&&!p.played?' · 轮空/无记录':''}</title></circle>`).join('')}</g>`}).join('')}</svg>`;
  const svg=scroll.querySelector('svg');const locate=e=>{const rect=svg.getBoundingClientRect();updateDate(Math.round(((e.clientX-rect.left)*width/rect.width-left)/(width-left-right)*dates.length));};svg.onpointermove=e=>{if(e.pointerType==='mouse')locate(e)};svg.onclick=locate;highlight();updateDate(selected);$('trend-zoom').textContent=Math.round(zoom*100)+'%';$('trend-out').disabled=zoom<=1;$('trend-in').disabled=zoom>=3;
 };
 $('close-score-trend').onclick=()=>dialog.close();$('trend-show-all').onclick=()=>{focus=null;highlight()};dialog.querySelectorAll('[data-team-legend]').forEach(b=>b.onclick=()=>{focus=focus===b.dataset.teamLegend?null:b.dataset.teamLegend;highlight()});$('trend-day').oninput=e=>{updateDate(Number(e.target.value));scroll.scrollLeft=Math.max(0,x(selected)-scroll.clientWidth/2)};$('trend-in').onclick=()=>{zoom=Math.min(3,zoom+.5);draw()};$('trend-out').onclick=()=>{zoom=Math.max(1,zoom-.5);draw()};$('trend-fit').onclick=()=>{zoom=1;scroll.scrollLeft=0;draw()};
 const resize=()=>draw();window.addEventListener('resize',resize);dialog.addEventListener('close',()=>{window.removeEventListener('resize',resize);dialog.remove()},{once:true});draw();
}

function homeNextMatchDay(){
 const day=nextMatchDay(tournament),ended=day.state==='finished';
 return `<section id="home-next-matchday" class="home-next-matchday ${day.matches.length?'illustrated-matchday':''}"><div class="section-head"><h2>${ended?'赛事已结束':day.state==='today'?'今日比赛日':'下一比赛日'}</h2><a href="${href('schedule')}">完整赛程 →</a></div>${day.date?`<p class="matchday-date">${esc(day.date)} <small>${day.matches.length} 场对局</small></p>`:''}${day.matches.length?`<div class="home-fixtures">${day.matches.map(m=>`<article class="home-fixture" data-fixture-id="${esc(m.id)}"><div class="home-fixture-head"><strong>${esc(m.time||'时间待定')}</strong><span>${esc(stageName(m.stageId))} · ${esc(tableName(m.table))}</span></div><div class="home-fixture-lineup">${scheduleLineup(m,true)}</div>${m.resources?.commentators?.length?`<p class="note">解说：${esc(m.resources.commentators.join('、'))}</p>`:''}${m.resultId?`<a href="${href('result',{id:m.resultId})}" class="home-fixture-result">查看赛果</a>`:m.live?`<div class="home-fixture-result">${matchdayLive(m)}</div>`:''}</article>`).join('')}</div>${tournament.type==='team'?'<p class="fixture-switch-hint">点击卡片切换队伍 / 选手<span class="fixture-order-desktop"> · 已定座次从左至右：东、南、西、北</span><span class="fixture-order-mobile"> · 已定座次：上排东、南，下排西、北</span></p>':''}`:`<p class="note">${ended?'本赛事已完结。':'后续赛程尚未公布。'}</p>`}</section>`;
}

// Revalidate cached public data; never overlap refreshes or redraw an open dialog.
let publicRefreshBusy=false, pendingPublicData=null;
setInterval(()=>refreshPublicData(false),30000);

// Reuse the page's existing filter handlers in one compact search toolbar.
function compactFilters(){
 const filters=document.querySelector('.filters'),search=$('search');if(!filters||!search)return;
 const apply=$('apply'),reset=$('reset'),labels=[...filters.querySelectorAll(':scope > label')].filter(x=>!x.contains(search));
 const bar=document.createElement('div');bar.className='search-toolbar';
 const searchBox=document.createElement('div');searchBox.className='search-toolbar-input';
 search.type='hidden';
 const entry=document.createElement('input');entry.type='search';entry.setAttribute('aria-label','添加搜索关键词');const target=route==='teams'?'队伍名':route==='players'?'选手名':'选手 / 队伍';entry.placeholder=(params.get('search')?'继续搜索':'搜索')+target;entry.setAttribute('aria-label',entry.placeholder);
 const clearResults=()=>navigate('results',{month:$('result-month').value});
 const chips=document.createElement('div');chips.className='search-chips';
 function chip(label,remove){const item=document.createElement('span');item.className='search-chip';const text=document.createElement('span');text.textContent=label;const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','移除 '+label);close.onclick=remove;item.append(text,close);chips.append(item)}
 const words=searchWords(params.get('search'));
 words.forEach((word,i)=>chip(word,()=>{const q=Object.fromEntries(params),remaining=words.filter((_,n)=>n!==i);if(remaining.length)q.search=remaining.join(' ');else delete q.search;navigate(route,q)}));
 const fields={from:'开始',to:'结束',state:'状态',team:'队伍',min:'至少出场',sort:'指标',yakuman:'仅看役满',penalty:'含积分调整',month:'月份',stage:'阶段'};
 Object.entries(fields).forEach(([key,label])=>{const value=params.get(key);if(!value||value==='all'||value==='live'||key==='min'&&(route==='teams'||value==='0')||key==='sort'&&value==='total')return;const control=$(key);const text=control?.tagName==='SELECT'?control.selectedOptions[0]?.textContent:key==='stage'?stageName(value):value;chip(key==='yakuman'||key==='penalty'?label:label+'：'+text,()=>{const q=Object.fromEntries(params);delete q[key];navigate(route,q)})});
 const existingApply=apply.onclick;
 apply.onclick=()=>{search.value=[...new Set([...words,...searchWords(entry.value)])].join(' ');existingApply()};
 const submit=document.createElement('button');submit.type='button';submit.className='search-submit';submit.setAttribute('aria-label','搜索');submit.title='搜索';submit.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>';
 submit.onclick=()=>apply.click();entry.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply.click()}};
 searchBox.append(submit,chips,entry,search);bar.append(searchBox);
 if(labels.length){
  const details=document.createElement('details');details.className='search-filter-menu';
  const summary=document.createElement('summary');summary.textContent='+ 添加筛选条件';summary.setAttribute('aria-label','展开筛选条件');
  const panel=document.createElement('div');panel.className='search-filter-panel';panel.append(...labels);
  apply.textContent='应用筛选';apply.className='button';panel.append(apply);details.append(summary,panel);bar.append(details);
  summary.addEventListener('click',e=>{
   if(!matchMedia('(max-width:640px)').matches)return;e.preventDefault();details.open=false;
   const sheet=document.createElement('dialog');sheet.className='mobile-filter-sheet';sheet.setAttribute('aria-label','筛选条件');
   const head=document.createElement('div');head.className='mobile-filter-head';const title=document.createElement('h2');title.textContent=route==='schedule'?'筛选赛程':'筛选条件';const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','关闭筛选');head.append(title,close);
   const body=document.createElement('div');body.className='mobile-filter-body';body.append(...labels);labels.forEach(l=>l.classList.toggle('mobile-date-field',!!l.querySelector('input[type=date]')));
   const message=$('filter-message'),anchor=message?document.createComment('filter-message'):null;if(message){message.before(anchor);body.append(message)}
   const foot=document.createElement('div');foot.className='mobile-filter-footer';const clear=document.createElement('button');clear.type='button';clear.textContent=route==='results'?'清除筛选':'重置';clear.onclick=()=>{if(route==='results'){sheet.close();clearResults();return}body.querySelectorAll('input,select').forEach(c=>{if(c.tagName==='SELECT'){c.selectedIndex=0}else if(c.type==='checkbox'){c.checked=false}else c.value=c.type==='number'?'0':''});if(message)message.textContent=''};
   apply.textContent='查看结果';apply.setAttribute('aria-label','查看结果');foot.append(clear,apply);sheet.append(head,body,foot);document.body.append(sheet);
   const restore=()=>{panel.append(...labels,apply);apply.textContent='应用筛选';apply.setAttribute('aria-label','应用筛选');if(anchor){anchor.replaceWith(message)}sheet.remove();summary.focus()};sheet.addEventListener('close',restore,{once:true});close.onclick=()=>sheet.close();sheet.addEventListener('click',ev=>{if(ev.target===sheet){const r=sheet.getBoundingClientRect();if(ev.clientY<r.top||ev.clientX<r.left||ev.clientX>r.right)sheet.close()}});
   const prior=apply.onclick;apply.onclick=()=>{if(message)message.textContent='';prior();if(!message?.textContent.trim())sheet.close() };sheet.addEventListener('close',()=>{apply.onclick=prior},{once:true});sheet.showModal();close.focus();
  });
 }
 reset.onclick=()=>{if(route==='results'){clearResults();return}if(location.hash===href(route))render();else navigate(route)};reset.textContent='×';reset.title=route==='results'?'清除筛选':'重置全部条件';reset.setAttribute('aria-label',reset.title);reset.className='search-tool-button';reset.removeAttribute('style');reset.hidden=route==='results'?!Array.from(params).some(([k,v])=>!['month','event','focus'].includes(k)&&v&&v!=='all'):!chips.childElementCount;bar.append(reset);
 const refresh=document.createElement('button');refresh.type='button';refresh.className='search-tool-button';refresh.textContent='⟳';refresh.title='刷新数据';refresh.setAttribute('aria-label','刷新数据');refresh.onclick=()=>refreshPublicData(true);bar.append(refresh);
 filters.replaceWith(bar);
 const oldToggle=$('toggle-schedule-filters');if(oldToggle)oldToggle.remove();const oldPanel=$('schedule-filter-panel');if(oldPanel)oldPanel.hidden=false;
}
document.addEventListener('click',e=>{document.querySelectorAll('.search-filter-menu[open]').forEach(d=>{if(!d.contains(e.target))d.open=false})});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.search-filter-menu[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus()})});


// Keep the event artwork and real logo while prioritizing the public records.
function refinePublicLayout(){
 document.body.dataset.publicPage=route;
 if(!['teams','players'].includes(route))return;
 const content=$('content');
 const heading=content.querySelector('.page-title h1');if(heading)heading.textContent=route==='teams'?'队伍榜':'个人榜';
 const table=content.querySelector('.table-scroll:not(#eliminated-teams)');
 if(!table){
  const stages=content.querySelector('.stage-nav');
  if(stages){const controls=document.createElement('div');controls.className='ranking-controls';stages.before(controls);controls.append(stages)}
 }
 if(table){
  const tools=document.createElement('div');tools.className='ranking-view-tools';
  const detail=document.createElement('button');detail.type='button';detail.className='ranking-detail-toggle';detail.textContent='详细数据';detail.setAttribute('aria-expanded','false');
  detail.onclick=()=>{const expanded=table.classList.toggle('ranking-expanded');detail.setAttribute('aria-expanded',String(expanded));detail.textContent=expanded?'精简数据':'详细数据'};
  tools.append(detail);const stageNav=content.querySelector('.stage-nav');const controls=document.createElement('div');controls.className='ranking-controls';if(stageNav){stageNav.before(controls);controls.append(stageNav,tools)}
  const trend=$('all-team-trend');if(trend)tools.prepend(trend);
  table.classList.add('ranking-table');
  const columnLabels=[...table.querySelectorAll('thead th')].map(cell=>cell.textContent.trim());
  table.querySelectorAll('tr').forEach(row=>[...row.children].forEach((cell,index)=>{
   if(cell.colSpan>1)return;
   if(route==='teams'&&index===6&&cell.tagName==='TD'){
    const name=row.querySelector('.identity > strong');
    if(name){
     const games=document.createElement('span');
     games.className='team-games';
     games.textContent='已赛 '+cell.textContent.trim()+' 半庄';
     name.append(games);
     cell.classList.add('team-games-column');
    }
   }
   cell.dataset.label=route==='teams'&&index===6?'半庄（已完成 / 总数）':columnLabels[index]||'';
   cell.dataset.column=cell.classList.contains('placement-counts')||cell.textContent==='顺位数'?'placements':String(route==='players'&&index===8?7:index);
  }));
  table.querySelectorAll('tr').forEach(row=>{
   if(row.children.length<2)return;
   const first=row.firstElementChild,rank=first.querySelector('.rank');
   const cell=document.createElement(first.tagName==='TH'?'th':'td');cell.className='compact-rank';cell.textContent=rank?.textContent||'名次';row.prepend(cell);
   if(first.tagName==='TH')first.dataset.compactLabel=route==='teams'?'队伍':'选手';
  });
 }
 const selected=route==='teams'?teamBoardContext(tournament,params.get('stage')||'live',params.get('metric')).stage:(!params.get('stage')||['all','live'].includes(params.get('stage'))?tournament.currentStage:params.get('stage'));
 const records=getStats(route==='teams'?'team':'player',selected,'competitive');
 if(!records.some(r=>r.games>0)){
  content.querySelectorAll('.leader-banner,.player-top').forEach(el=>el.remove());
  const note=document.createElement('p');note.className='ranking-wait';note.textContent='等待首场成绩 · 排名将在赛果发布后更新';
  (table||content.querySelector('.empty'))?.before(note);
  table?.querySelectorAll('.rank,tbody .compact-rank').forEach(el=>el.textContent='—');
 }
 const head=content.querySelector('.section-head:has(#all-team-trend)');
 if(head)head.remove();
 content.querySelectorAll('.section-head').forEach(el=>{if(el.textContent.trim()==='队伍积分')el.remove()});
 if($('all-team-trend'))$('all-team-trend').textContent='积分走势';
}


function alignSchedulePreview(){
 if(route!=='schedule')return;
 const groups=document.querySelectorAll('.refined-schedule');
 groups.forEach(group=>{
  group.classList.add('schedule-preview');
  group.querySelectorAll('.schedule-row').forEach(card=>{
   const head=document.createElement('div');head.className='fixture-heading';
   head.append(card.querySelector('.schedule-time'),card.querySelector('h3'));
   const result=card.querySelector('.schedule-result-link');if(result)head.append(result);
   const status=document.createElement('div');status.className='fixture-status';const badge=head.querySelector('.badge');if(badge)status.append(badge.cloneNode(true));if(result)status.append(result.cloneNode(true));card.append(status);card.prepend(head);
  });
 });
 if(tournament.type!=='team'||!groups.length)return;
 const bar=document.createElement('div');bar.className='fixture-viewbar';
 const caption=document.createElement('span');caption.textContent='已定座次：东 · 南 · 西 · 北';
 const switcher=document.createElement('div');switcher.className='fixture-switch';switcher.setAttribute('aria-label','赛程展示方式');
 ['team','player'].forEach(mode=>{const button=document.createElement('button');button.type='button';button.textContent=mode==='team'?'队伍':'选手';button.setAttribute('aria-pressed',String(mode==='team'));button.onclick=()=>{
  document.querySelectorAll('.schedule-row[data-fixture-id]').forEach(card=>{const m=tournament.schedule.find(x=>x.id===card.dataset.fixtureId);if(m&&fixtureView(m)!==mode)card.querySelector('.fixture-view-toggle')?.click()});
  switcher.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 };switcher.append(button)});
 bar.append(caption,switcher);groups[0].querySelector('h2').after(bar);
 const modes=[...groups].flatMap(g=>[...g.querySelectorAll('[data-fixture-id]')]).map(c=>fixtureView(tournament.schedule.find(m=>m.id===c.dataset.fixtureId)));
 switcher.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(modes.every(m=>m===(i?'player':'team')))));
}


function addFilterFeedback(count,unit){
 const active=['search','from','to','state','yakuman','penalty','month','stage','team'].some(k=>params.get(k)&&!['all','live'].includes(params.get(k)));
 const feedback=document.createElement('div');feedback.className='filter-feedback';feedback.setAttribute('role','status');
 const text=document.createElement('span');text.textContent=`当前月份 · ${active?'找到':'共'} ${count} ${unit}`;if(params.get('month')==='all')text.textContent=`全部月份 · ${count} ${unit}`;
 feedback.append(text);
 const clear=()=>navigate(route);
 if(active){const button=document.createElement('button');button.type='button';button.textContent='清除条件';button.onclick=clear;feedback.append(button)}
 const anchor=$('schedule-filter-panel')||document.querySelector('.filters');anchor?.after(feedback);
 if(!count&&active){const emptyBox=$('content').querySelector('.empty');if(emptyBox){const button=document.createElement('button');button.type='button';button.className='button clear-empty';button.textContent='清除筛选';button.onclick=clear;emptyBox.append(button)}}
}

function refreshNotice(message,error=false){
 let notice=$('public-refresh-status');if(!notice){notice=document.createElement('div');notice.id='public-refresh-status';notice.className='public-refresh-status';notice.setAttribute('role','status');document.body.append(notice)}
 notice.replaceChildren(document.createTextNode(message));notice.classList.toggle('is-error',error);
 if(error){const retry=document.createElement('button');retry.type='button';retry.textContent='重试';retry.onclick=()=>refreshPublicData(true);notice.append(retry)}
 clearTimeout(refreshNotice.timer);if(!error)refreshNotice.timer=setTimeout(()=>notice.remove(),3500);
}
async function refreshPublicData(manual=false){
 if(publicRefreshBusy||!data||window.highlightMediaInUse?.())return;
 if(!manual&&(document.hidden||document.activeElement?.closest('.search-toolbar')||document.querySelector('.search-filter-menu[open],dialog[open]')))return;
 const startedHash=location.hash;
 publicRefreshBusy=true;
 const button=document.querySelector('[aria-label="刷新数据"]');if(button){button.disabled=true;button.setAttribute('aria-busy','true')}
 if(manual)refreshNotice('正在更新，当前内容仍可查看');
 try{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);let response;try{response=await fetch('./data.json',{cache:'no-cache',signal:controller.signal})}finally{clearTimeout(timeout)}if(!response.ok)throw Error('refresh');
  const next=await response.json();if(!Array.isArray(next.tournaments))throw Error('invalid data');
  const changed=JSON.stringify(data.tournaments)!==JSON.stringify(next.tournaments);
  if(changed)pendingPublicData=next;
  const editing=window.highlightMediaInUse?.()||document.querySelector('.search-filter-menu[open],dialog[open]')||document.activeElement?.matches('.search-toolbar input');
  if(pendingPublicData&&!editing&&location.hash===startedHash){
   const scroll={x:window.scrollX,y:window.scrollY};const expanded=!!document.querySelector('.ranking-expanded'),tab=document.querySelector('.profile-tabs [aria-selected="true"]')?.dataset.profileTab;
   data=pendingPublicData;pendingPublicData=null;render({preserveScroll:true});
   if(expanded)document.querySelector('.ranking-detail-toggle')?.click();
   if(tab)document.querySelector(`[data-profile-tab="${tab}"]`)?.click();
   window.scrollTo(scroll.x,scroll.y);
  }
  if(manual)refreshNotice(pendingPublicData?'数据已获取，结束当前操作后更新':'已更新 · 刚刚');
 }catch(_){if(manual)refreshNotice('更新失败，已保留当前内容',true)}
 finally{publicRefreshBusy=false;if(button){button.disabled=false;button.removeAttribute('aria-busy')}}
}

function refineProfile(){
 if(!['team','player'].includes(route))return;
 const content=$('content'),hero=content.querySelector('.detail-hero'),metrics=content.querySelector('.metric-grid');if(!hero||!metrics)return;
 content.classList.add('has-profile');
 const core=document.createElement('div');core.className='profile-core';[...metrics.children].slice(0,3).forEach(el=>core.append(el.cloneNode(true)));hero.after(core);
 if(route==='team'){
  const ctx=teamBoardContext(tournament,params.get('stage')||'live'),rows=getStats('team',ctx.stage,'competitive'),record=rows.find(r=>r.id===params.get('id'));
  if(record){const rank=rows.some(r=>r.games>0)?rows.filter(r=>r.total>record.total).length+1:'—';core.innerHTML=[['阶段排名',rank],['阶段竞技分',fmt(record.total)],['已出场',record.games+' 场']].map(([label,value])=>`<div><span>${label}</span><strong>${value}</strong></div>`).join('')}
 }

 const bio=hero.querySelector('p');if(bio&&bio.textContent.length>90){bio.classList.add('profile-bio');const button=document.createElement('button');button.type='button';button.className='bio-toggle';button.textContent='展开简介';button.setAttribute('aria-expanded','false');button.onclick=()=>{const open=bio.classList.toggle('expanded');button.textContent=open?'收起简介':'展开简介';button.setAttribute('aria-expanded',String(open))};bio.after(button)}
 const tabs=document.createElement('div');tabs.className='profile-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','资料内容');
 const records=document.createElement('section'),stats=document.createElement('section'),members=document.createElement('section');
 records.id='profile-records';stats.id='profile-stats';members.id='profile-members';
 const all=[...content.children];let section='';
 all.forEach(el=>{if(el===metrics){stats.append(el);return}if(el.classList.contains('section-head')){section=el.querySelector('h2')?.textContent==='队伍成员与贡献'?'members':el.querySelector('h2')?.textContent==='最近对局'?'records':'stats'}if(section)(section==='members'?members:section==='records'?records:stats).append(el)});
 const fixtures=document.createElement('section');fixtures.id='profile-fixtures';
 if(route==='team'){
  const matches=tournament.schedule.filter(m=>(stage(params)==='all'||m.stageId===stage(params))&&m.players.some(p=>p.teamId===params.get('id'))).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
  fixtures.innerHTML=matches.map(m=>`<div class="card profile-fixture" data-fixture-id="${esc(m.id)}"><div class="schedule-time">${esc(m.date)} · ${esc(m.time)}</div><p class="note">${esc(stageName(m.stageId))} · ${esc(tableName(m.table))} · ${m.state==='completed'?'已完赛':m.state==='cancelled'?'已取消':'待开始'}</p>${scheduleLineup(m)}</div>`).join('')||empty('尚未公布相关赛程');
 }
 const panels=route==='team'?[['members','队员',members],['fixtures','赛程',fixtures],['records','战绩',records],['stats','数据统计',stats]]:[['records','比赛记录',records],['stats','数据统计',stats]];
 panels.forEach(([key,label,panel],index)=>{panel.setAttribute('role','tabpanel');panel.hidden=index!==0;panel.setAttribute('aria-labelledby','tab-'+key);const b=document.createElement('button');b.id='tab-'+key;b.type='button';b.dataset.profileTab=key;b.textContent=label;b.setAttribute('role','tab');b.setAttribute('aria-controls',panel.id);b.setAttribute('aria-selected',String(index===0));b.onclick=()=>{panels.forEach(([k,,p])=>p.hidden=k!==key);tabs.querySelectorAll('button').forEach(x=>x.setAttribute('aria-selected',String(x===b)))};tabs.append(b)});
 content.append(tabs,...panels.map(x=>x[2]));
 const stageNav=content.querySelector(':scope > .stage-nav');if(stageNav){const controls=document.createElement('div');controls.className='ink-profile-controls';tabs.before(controls);controls.append(stageNav,tabs)}
 const identity=document.createElement('div');identity.className='ink-profile-identity';hero.before(identity);identity.append(hero,core);
 const kicker=hero.querySelector('.eyebrow');if(kicker)kicker.textContent=route==='team'?(window.HQL_BRAND?.name||'')+' · 队伍资料':(window.HQL_BRAND?.name||'')+' · 选手资料';
 if(route==='team'){
  tabs.querySelector('[data-profile-tab="members"]').textContent='队伍概览';
  members.classList.add('ink-team-overview');members.querySelector('.section-head h2').textContent='队员';
  const overview=document.createElement('div');overview.className='ink-profile-overview';
  const id=params.get('id'),selected=stage(params),today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
  const upcoming=tournament.schedule.filter(m=>m.state==='scheduled'&&m.date>=today&&(selected==='all'||m.stageId===selected)&&m.players.some(p=>p.teamId===id)).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))[0];
  const recent=sortedResults().filter(m=>(selected==='all'||m.stageId===selected)&&m.seats.some(s=>s.teamId===id));
  overview.innerHTML=`<section><div class="section-head"><h2>接下来的比赛</h2><button type="button" data-profile-jump="fixtures">全部赛程 →</button></div><div class="ink-upcoming">${upcoming?`<div class="ink-match-date"><strong>${esc(upcoming.date.slice(5).replace('-','.'))}</strong><small>${esc(upcoming.date.slice(0,4))}</small></div><div><strong>${esc(upcoming.time)}</strong><small>${esc(stageName(upcoming.stageId))} · ${esc(tableName(upcoming.table))}</small><p>${upcoming.players.map(p=>esc(team(p.teamId)?.name||'队伍待核对')).join(' · ')}</p></div><span class="badge">待开始</span>`:'<p class="note">暂无已公布的后续赛程</p>'}</div></section><section><div class="section-head"><h2>战绩概况</h2><button type="button" data-profile-jump="records">比赛记录 →</button></div><div class="ink-record-summary">${recent.length?`<strong>${recent.length} 场已发布对局</strong><p>最近比赛：${esc(recent[0].date)}</p>`:'<strong>等待首场成绩</strong><p>已发布的比赛成绩将在这里展示</p>'}</div></section>`;
  overview.querySelectorAll('[data-profile-jump]').forEach(b=>b.onclick=()=>tabs.querySelector(`[data-profile-tab="${b.dataset.profileJump}"]`).click());members.append(overview);
 }
}
