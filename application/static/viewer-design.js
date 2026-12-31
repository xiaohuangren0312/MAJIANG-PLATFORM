// Decorative only: retain published ranks, including ties and unranked entries.
function decorateRankingRice(){
 if(!['home','players','teams'].includes(route))return;
 const grains=[[9,5,-44],[6,9,-28],[11,12,35],[5,16,-18],[10,19,44],[7,23,-38],[13,26,58],[17,29,70]];
 const side=`<path class="rice-stem" d="M10 3C2 14 7 27 25 33"/>${grains.map(([x,y,a])=>`<g transform="translate(${x} ${y}) rotate(${a})"><ellipse class="rice-grain" rx="1.55" ry="3.25"/><path class="rice-grain-light" d="M-.45 -2.1Q-1 .1-.25 1.8"/></g>`).join('')}`;
 const art=`<svg class="rank-rice-art" viewBox="0 0 48 36" aria-hidden="true" focusable="false"><g>${side}</g><g transform="translate(48 0) scale(-1 1)">${side}</g></svg>`;
 document.querySelectorAll('#content .rank').forEach(el=>{
  if(el.classList.contains('rice-rank'))return;
  const label=el.textContent.trim();el.classList.add('rice-rank');
  if(!['1','2','3'].includes(label))return;
  el.dataset.podium=label;el.innerHTML=art+`<span class="rank-rice-number">${label}</span>`;
 });
}
function homeNextMatchDay(){const day=nextMatchDay(tournament);return `<section class="viewer-matchday"><div class="section-head"><div><h2>${day.state==='finished'?'赛事已结束':day.state==='today'?'今日比赛日':'下一比赛日'}</h2>${day.date?`<p>${esc(day.date)} · ${day.matches.length} 场半庄</p>`:''}</div><a href="${href('schedule')}">完整赛程 →</a></div>${day.matches.length?groupFixtures(day.matches):empty(day.state==='finished'?'本赛事已完结。':'后续赛程尚未公布。')}</section>`}
function viewerRanking(){
 const kind=tournament.type==='team'?'team':'player',ctx=teamBoardContext(tournament),selected=ctx.stage;
 const rows=[...(kind==='team'?ctx.rows:getStats('player',selected,'competitive'))].sort((a,b)=>b.total-a.total),moves=rankMovements(tournament,kind,selected,rows),q=qualificationMap(tournament,kind,selected);
 return `<div class="viewer-rank-scroll"><table class="viewer-rank"><thead><tr><th>排名 / ${kind==='team'?'队伍':'选手'}</th><th>积分 PT</th><th>名次变化</th><th>最近${kind==='team'?'比赛日':'半庄'}变动</th><th>距前一名</th><th>${kind==='team'?'本阶段半庄':'场数'}</th></tr></thead><tbody>${rows.map((r,i)=>{const rank=rows.findIndex(x=>x.total===r.total)+1,boundary=q&&!q.special&&i&&q.rows[rows[i-1].id]?.rank<=q.count&&q.rows[r.id]?.rank>q.count;return `${boundary?'<tr class="qualification-divider"><td colspan="6">晋级线 · 前 '+q.count+' 名，同分并列</td></tr>':''}<tr><td><a class="identity" href="${href(kind,{id:r.id,stage:selected})}"><span class="rank">${rows.some(x=>x.games)?rank:'—'}</span>${kind==='team'?teamMark(r.id):avatar(r.id)}<strong>${esc(r.name)}</strong>${q?.special&&q.rows[r.id]?.qualified?'<small class="badge">已晋级</small>':''}</a></td><td class="${cl(r.total)}">${fmt(r.total)}</td><td>${rankChangeLabel(moves[r.id])}</td><td>${trendControl(kind,r.id,selected)}</td><td class="rank-gap">${i?((rows[i-1].total-r.total)/10).toFixed(1):'—'}</td><td>${kind==='team'?phaseProgress(r.id,selected,r.games):r.games}</td></tr>`}).join('')}</tbody></table></div>`;
}
function home(){
 window.HqlHome.render();
}
