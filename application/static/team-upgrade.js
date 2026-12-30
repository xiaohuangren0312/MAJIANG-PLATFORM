(function(){
'use strict';

// The only source for individual form and matchups is published table results.
// Totals stay in integer tenths; no carry is attributed to individual players.
function teamRecord(results,teamId,selected){
 const members=new Map(), opponents=new Map(), games=[];
 for(const match of results){
  if(selected!=='all' && match.stageId!==selected) continue;
  const seat=match.seats.find(s=>s.teamId===teamId);
  if(!seat) continue;
  games.push({match,seat});
  if(seat.playerId){
   const member=members.get(seat.playerId) || {count:0,total:0};
   member.count++;
   member.total=member.total!==null&&Number.isFinite(seat.teamPoints)?member.total+seat.teamPoints:null;
   members.set(seat.playerId,member);
  }
  for(const other of match.seats){
   if(!other.teamId||other.teamId===teamId)continue;
   const rival=opponents.get(other.teamId)||{id:other.teamId,meetings:[],ahead:0,compared:0,gap:0};
   const gap=Number.isFinite(seat.teamPoints)&&Number.isFinite(other.teamPoints)?seat.teamPoints-other.teamPoints:null;
   rival.meetings.push({match,gap});
   if(gap===null)rival.gap=null;
   else{
    if(rival.gap!==null) rival.gap+=gap;
    rival.compared++;
    if(gap>0)rival.ahead++;
   }
   opponents.set(other.teamId,rival);
  }
 }
 return {members,games,rivals:[...opponents.values()].sort((a,b)=>b.meetings.length-a.meetings.length)};
}

function zoneFor(qualification,id,atLine){
 const row=qualification?.rows[id];
 if(!row||row.pending)return null;
 if(row.qualified){
  if(atLine) return ['edge',qualification.confirmed?'压线晋级':'晋级线上'];
  return ['above',qualification.confirmed?'已晋级':'晋级区'];
 }
 return ['below',qualification.confirmed?'已止步':'线外'];
}

if(typeof module!=='undefined') module.exports={teamRecord,zoneFor};
if(typeof window==='undefined')return;

function upgradeBoard(){
 const ctx=teamBoardContext(tournament,params.get('stage')||'live');
 const q=qualificationMap(tournament,'team',ctx.stage);
 if(!q||(!q.special&&!document.querySelector('#gap-mode')))return;
 document.querySelectorAll('#content .ranking-table tbody tr .identity[href]').forEach(link=>{
  const row=link.closest('tr'),name=link.querySelector('strong');
  if(!name||row.dataset.zone)return;
  const id=new URLSearchParams(link.hash.split('?')[1]).get('id');
  const zone=zoneFor(q,id,row.classList.contains('at-cut'));
  if(!zone)return;
  row.dataset.zone=zone[0];
  const scoreCell=row.querySelector('.points-large');
  if(scoreCell)scoreCell.dataset.zoneLabel=zone[1];
  const tag=(q.special&&name.querySelector('small.badge'))||document.createElement('small');
  tag.className='team-zone';tag.textContent=zone[1];
  name.insertBefore(tag,name.querySelector('.team-games,small:not(.team-zone)'));
 });
}

const score=value=>Number.isFinite(value)?`<b class="${cl(value)}">${fmt(value)}</b>`:'—';

function recentForm(games){
 const recent=games.slice(0,5).reverse();
 const sum=recent.every(g=>Number.isFinite(g.seat.teamPoints))?recent.reduce((n,g)=>n+g.seat.teamPoints,0):null;
 return `<section class="team-form">
 <header><h3>近 ${recent.length} 半庄</h3><span>合计 ${score(sum)} PT</span></header>
 <div class="team-games-strip">${recent.map(({match,seat})=>`<a href="${resultLink(match.id)}" title="${esc(match.date+' '+match.time)} · 对局详情">
 <small>${esc(match.date.slice(5).replace('-','.'))}</small>
 <strong data-place="${Number(seat.rank)}">${seat.rank?esc(seat.rank)+'位':'—'}</strong>
 ${score(seat.teamPoints)}</a>`).join('')}</div>
 <footer><span>平均顺位 ${recent.every(g=>g.seat.rank)?fixed(recent.reduce((n,g)=>n+g.seat.rank,0)/recent.length):'—'}</span><span>点选查看对局 ›</span></footer>
 </section>`;
}

function headToHead(rivals){
 const row=r=>`<details class="team-duel">
 <summary><span>${esc(team(r.id)?.name||'未记录')}</span><span>${r.meetings.length}</span><span>${r.compared===r.meetings.length?r.ahead:'—'}</span><span>${score(r.gap)}</span></summary>
 <div>${r.meetings.map(({match,gap})=>`<a href="${resultLink(match.id)}"><span>${esc(match.date)}　${esc(match.time)}</span><span>${score(gap)} PT　›</span></a>`).join('')}</div>
 </details>`;
 return `<section class="team-rivals">
 <header><h3>交手记录</h3><span>同桌 PT 对比</span></header>
 <div class="team-duel-labels"><span>对手</span><span>同桌</span><span title="本队当场 PT 更高的半庄数">领先</span><span>净胜 PT</span></div>
 ${rivals.slice(0,5).map(row).join('')}
 ${rivals.length>5?`<details class="team-all-rivals"><summary>其余 ${rivals.length-5} 支队伍</summary>${rivals.slice(5).map(row).join('')}</details>`:''}
 </section>`;
}

function upgradeProfile(){
 const host=document.getElementById('profile-members');
 if(!host||host.querySelector('.team-review'))return;
 const selected=stage(params),id=params.get('id');
 const gameLabel=document.querySelector('#content .profile-core>div:last-child>span');
 if(gameLabel?.textContent==='本阶段半庄 · 已完成 / 总数'){
  gameLabel.title=gameLabel.textContent;
  gameLabel.textContent='本阶段半庄';
 }
 const back=document.querySelector('#content .back-link');
 if(back&&selected!=='all')back.href=href('teams',{stage:selected});
 const {members,games,rivals}=teamRecord(sortedResults(),id,selected);
 if(!games.length)return;
 const heading=host.querySelector(':scope > .section-head');
 if(!heading)return;
 heading.querySelector('h2').textContent='选手贡献';
 const hint=heading.querySelector('p');
 if(hint)hint.textContent='当场代表本队 · 不含带入';
 host.querySelectorAll('a.rank-row').forEach(link=>{
  const member=members.get(new URLSearchParams(link.hash.split('?')[1]).get('id'));
  const total=link.querySelector('.num');
  if(!total)return;
  total.innerHTML=member?score(member.total):'—';
  const mean=document.createElement('small');
  mean.className='team-average';
  mean.textContent=member&&member.total!==null?'场均 '+fmt(member.total/member.count)+' PT':member?'记录不全':'未出场';
  total.append(mean);
 });
 heading.insertAdjacentHTML('beforebegin',`<div class="team-review">${recentForm(games)}${rivals.length?headToHead(rivals):''}</div>`);
}
window.refineTeamUpgrade=function(){
 if(tournament.type!=='team')return;
 if(route==='team')upgradeProfile();
 if(route==='teams')upgradeBoard();
};
})();
