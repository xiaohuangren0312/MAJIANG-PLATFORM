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
export function renderPage(){const kind=route==='teams'?'team':'player';if(kind==='team'&&tournament.type!=='team'){$('content').innerHTML=title('个人赛事','本赛事以个人参赛，请查看个人榜。')+`<a class="button" href="${href('players')}">前往个人榜</a>`;return}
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
export function prepare(){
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
