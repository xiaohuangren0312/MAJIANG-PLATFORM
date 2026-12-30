// Use complete public match days, independently of any search filters.
function dayStandings(t,stage,date){
 const fixtures=t.schedule.filter(m=>m.stageId===stage&&m.date===date&&m.state!=='cancelled');
 if(!fixtures.length)return null;
 const field=t.statistics[stage]?.competitive?.team||[];
 const assigned=fixtures.every(m=>m.players?.length===4&&m.players.every(p=>p.teamId));
 const played=new Set(fixtures.flatMap(m=>m.players?.map(p=>p.teamId)||[]));
 const rest=assigned?field.filter(r=>!played.has(r.id)):[];
 const changes=new Map();
 for(const m of t.results){
  if(m.stageId!==stage||m.date!==date)continue;
  for(const seat of m.seats){
   const id=seat.teamId;
   if(!id)continue;
   const prev=changes.get(id);
   changes.set(id,prev===null||!Number.isFinite(seat.teamPoints)?null:(prev||0)+seat.teamPoints);
  }
 }
 const summary=t.dailySummaries?.find(s=>s.stageId===stage&&s.day===date);
 if(summary){
  changes.clear();
  for(const entry of summary.entries)changes.set(entry.teamId,entry.points);
 }
 const rows=field.filter(r=>changes.has(r.id)).map(r=>({id:r.id,name:r.name,delta:changes.get(r.id)}))
  .sort((a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity));
 return {rest,rows,partial:fixtures.some(m=>m.state!=='completed')};
}
function matchDaySummary(t,stage,date,multi){
 const day=dayStandings(t,stage,date);
 if(!day||(!day.rows.length&&!day.rest.length))return '';
 const link=r=>href('team',{id:r.id,stage});
 const changes=day.rows.map(r=>`<a href="${link(r)}">${teamMark(r.id)}<span>${esc(r.name)}</span><b class="${Number.isFinite(r.delta)?cl(r.delta):''}">${Number.isFinite(r.delta)?fmt(r.delta):'—'}</b></a>`).join('');
 return `<section class="day-ledger card">${multi?'<strong>'+esc(stageName(stage))+'</strong>':''}
 ${changes?`<header><strong>当日积分变动 <small>PT</small></strong>${day.partial?'<small>仅计已发布赛果</small>':''}</header><div class="day-scores">${changes}</div>`:''}
 ${day.rest.length?`<div class="day-rest"><span>轮空</span>${day.rest.map(r=>`<a href="${link(r)}">${esc(r.name)}</a>`).join('')}</div>`:''}</section>`;
}
function competitionFocus(t){
 if(t.archived||t.historical)return '';
 const stage=t.currentStage,kind=t.type==='team'?'team':'player';
 const phase=t.stages.find(s=>s.id===stage);
 if(!phase)return '';
 const matches=t.schedule.filter(m=>m.stageId===stage&&m.state!=='cancelled');
 const played=matches.filter(m=>m.state==='completed').length;
 const rows=(t.statistics[stage]?.competitive?.[kind]||[]).filter(r=>r.games&&Number.isFinite(r.total)).slice().sort((a,b)=>b.total-a.total);
 if(!matches.length&&!rows.length)return '';
 const first=rows[0],second=rows[1],leaders=rows.filter(r=>r.total===first.total);
 const q=qualificationMap(t,kind,stage),line=q&&!q.special&&rows.length>q.count&&rows.every(r=>q.rows[r.id]?.pending===false)&&rows.length===Object.keys(q.rows).length?rows[q.count-1]:null;
 const gap=second?((first.total-second.total)/10).toFixed(1):'';
 const board=href(kind==='team'?'teams':'players',{stage});
 const next=nextMatchDay(t);
 const leader=first?`<div><small>${leaders.length>1?'并列榜首':'当前榜首'}</small><strong>${leaders.map(r=>esc(r.name)).join('、')}</strong><span class="${cl(first.total)}">${fmt(first.total)} PT</span></div>`:'';
 const margin=second?`<div><small>榜首领先</small><strong>${gap} <small>PT</small></strong><span>${gap==='0.0'?'同分并列':'第二名 · '+esc(second.name)}</span></div>`:'';
 const cutoff=line?`<div><small>晋级线 · 前 ${q.count} 名</small><strong>${fmt(line.total)} <small>PT</small></strong><span>${esc(line.name)}</span></div>`:'';
 const upcoming=next.date?`<a href="${href('schedule',{month:next.date.slice(0,7),day:next.date})}"><small>${next.state==='today'?'今日比赛日':'下一比赛日'} ↗</small><strong>${esc(next.date.slice(5).replace('-',' / '))}</strong><span>${esc(next.matches.find(m=>m.state==='scheduled')?.time||'')} · ${next.matches.length} 半庄</span></a>`:'';
 return `<section class="event-focus card" aria-label="赛事焦点"><a href="${board}"><small>赛事焦点 · ${played===matches.length?'已完赛':played?'进行中':'待开始'} ↗</small><strong>${esc(phase.name)}</strong><span>已赛 ${played} / ${matches.length} 半庄 · 剩余 ${matches.length-played}</span></a>${leader}${margin}${cutoff}${upcoming}</section>`;
}
if(typeof module!=='undefined')module.exports={dayStandings};
