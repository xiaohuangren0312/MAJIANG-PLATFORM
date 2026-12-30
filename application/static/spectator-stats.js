// All totals are integer tenths of PT. A missing table score never counts as a win.
function meetingStats(matches){
 const pairs=new Map();
 for(const m of matches){
  for(const a of m.seats)for(const b of m.seats){
   if(!a.teamId||!b.teamId||a.teamId===b.teamId)continue;
   const key=a.teamId+':'+b.teamId;
   if(!pairs.has(key))pairs.set(key,{games:[],wins:0,ties:0,total:0,known:0});
   const pair=pairs.get(key);
   const gap=Number.isFinite(a.teamPoints)&&Number.isFinite(b.teamPoints)?a.teamPoints-b.teamPoints:null;
   if(gap!==null){pair.known++;pair.total+=gap;if(gap>0)pair.wins++;if(!gap)pair.ties++}
   pair.games.push({m,gap});
  }
 }
 return pairs;
}
if(typeof module!=='undefined')module.exports={meetingStats};
function showMeetings(){
 const trigger=$('all-team-trend');
 if(!trigger)return;
 const ctx=teamBoardContext(tournament,params.get('stage')||'live');
 const field=ctx.rows.slice().sort((a,b)=>b.total-a.total);
 if(field.length<2)return;
 const btn=document.createElement('button');
 btn.className='ranking-detail-toggle';btn.textContent='交手矩阵';trigger.after(btn);
 btn.onclick=()=>{
  const matches=sortedResults().filter(m=>m.stageId===ctx.stage);
  const pairs=meetingStats(matches);
  const dlg=document.createElement('dialog');
  dlg.className='meet-dialog';dlg.setAttribute('aria-label','队伍交手矩阵');
  dlg.innerHTML=`<header><h2>交手矩阵</h2><span>${esc(stageName(ctx.stage))}</span><button type="button">关闭 ×</button></header>
   <div class="meet-options"><select aria-label="交手指标"><option>同桌次数</option><option>净胜 PT</option><option>领先率</option></select><small>横行队伍对比纵列队伍 · 仅计有明细的半庄</small></div>
   <div class="meet-grid"></div><section class="meet-info" aria-live="polite"></section>`;
  const grid=dlg.querySelector('.meet-grid'),mode=dlg.querySelector('select'),info=dlg.querySelector('.meet-info');
  const badge=r=>`<span class="meet-team">${teamMark(r.id)}<span>${esc(r.name)}</span></span>`;
  let choice;
  function draw(){
   grid.innerHTML=`<table><thead><tr><th scope="col">队伍 / 对手</th>${field.map((r,i)=>`<th scope="col">${badge(r,i)}</th>`).join('')}</tr></thead><tbody>${field.map((a,i)=>`<tr><th scope="row">${badge(a,i)}</th>${field.map((b,j)=>{
    const p=pairs.get(a.id+':'+b.id);
    if(!p)return i===j?'<td class="meet-self"></td>':'<td>—</td>';
    const known=p.games.length===p.known;
    const value=[p.games.length,known?fmt(p.total):'—',known?pct(p.wins/p.known):'—'][mode.selectedIndex];
    return `<td><button data-pair="${i}:${j}" aria-label="${esc(a.name)} 对 ${esc(b.name)} · ${value}" class="${mode.selectedIndex===1&&known?cl(p.total):''}">${value}</button></td>`;
   }).join('')}</tr>`).join('')}</tbody></table>`;
   const pick=button=>{
    grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
    choice=button.dataset.pair;button.setAttribute('aria-pressed','true');
    const [a,b]=choice.split(':').map(k=>field[k]),p=pairs.get(a.id+':'+b.id);
    info.innerHTML=`<strong>${esc(a.name)}　对　${esc(b.name)}</strong>
     <p>同桌 ${p.games.length} 次 · ${p.wins} 次领先 · ${p.ties} 次持平 · ${p.known-p.wins-p.ties} 次落后 · ${p.known===p.games.length?'净胜 '+fmt(p.total)+' PT':'部分积分缺失'}</p>
     <div>${p.games.map(({m,gap})=>`<a href="${resultLink(m.id)}">${esc(m.date.slice(5))} ${esc(m.time)}　<b class="${gap===null?'':cl(gap)}">${fmt(gap)}</b> ›</a>`).join('')}</div>`;
   };
   grid.querySelectorAll('button').forEach(b=>b.onclick=()=>pick(b));
   const initial=grid.querySelector('[data-pair="'+choice+'"]')||grid.querySelector('button');
   if(initial)pick(initial);else info.textContent='本阶段暂无同桌明细';
  }
  const close=()=>dlg.close();
  dlg.querySelector('header button').onclick=close;mode.onchange=draw;
  window.addEventListener('hashchange',close);dlg.onclose=()=>{window.removeEventListener('hashchange',close);dlg.remove()};
  document.body.append(dlg);draw();dlg.showModal();
 };
}
function showPlayerAnalysis(){
 const host=$('profile-stats'),id=params.get('id'),phase=stage(params);
 const row=getStats('player',phase,'raw').find(r=>r.id===id);
 if(!host||!row?.games||!row.places?.length)return;
 const games=sortedResults().filter(m=>(phase==='all'||phase===m.stageId)&&m.seats.some(s=>s.playerId===id));
 const peak=games.find(m=>m.seats.some(s=>s.playerId===id&&s.score===row.best));
 const places=row.places;
 host.querySelector('.player-place-counts')?.remove();
 host.querySelector('.metric-grid')?.remove();
 const rate=v=>Number.isFinite(v)?pct(v):'—';
 const metric=(title,value,foot)=>`<div><small>${title}</small><strong>${value}</strong><span>${foot}</span></div>`;
 host.insertAdjacentHTML('afterbegin',`<section class="analysis-panel card"><header><h2>顺位分布</h2><small>${row.games} 半庄 · 平均顺位 ${fixed(row.avgRank)}</small></header>
 <div class="placement-bar">${places.map((n,i)=>`<i style="flex:${n};background:var(--place${i})"></i>`).join('')}</div>
 <div class="placement-key">${places.map((n,i)=>`<div><b style="border-color:var(--place${i})">${i+1} 位</b><strong>${rate(n/row.games)}</strong><small>${Number(n.toFixed(2))} 次</small></div>`).join('')}</div>
 <div class="player-rates">${metric("头名率",rate(row.topRate),"役满 "+(row.yakuman==null?"未采集":row.yakuman+" 次"))}${metric('连对率',rate(row.topTwo),'一、二位')}${metric('避四率',rate(row.avoidLast),'前三位')}${metric('最高终局点数',Number.isFinite(row.best)?row.best.toLocaleString():'—',peak?`<a href="${resultLink(peak.id)}">${esc(peak.date)} ›</a>`:'')}</div></section>`);
}
