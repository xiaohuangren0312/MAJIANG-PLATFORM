function scoreTimeline(t,kind,id,stage='all'){
 const matches=t.results.filter(m=>stage==='all'||m.stageId===stage).slice().sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.time||'').localeCompare(b.time||'')||a.number-b.number);
 if(kind==='player')return matches.filter(m=>m.seats.some(s=>s.playerId===id)).map((m,i)=>{const s=m.seats.find(s=>s.playerId===id);return {label:'第'+(i+1)+'半庄',date:m.date,delta:s.points??null,played:true}});
 const days=new Map();for(const m of matches){const key=m.date;let d=days.get(key);if(!d){d={label:key,parts:new Map()};days.set(key,d)}let part=d.parts.get(m.stageId);if(!part){part={delta:0,played:false,missing:false};d.parts.set(m.stageId,part)}for(const s of m.seats.filter(s=>s.teamId===id)){part.played=true;if(s.teamPoints==null)part.missing=true;else part.delta+=s.teamPoints}}
 for(const summary of t.dailySummaries||[]){if(stage!=='all'&&summary.stageId!==stage)continue;let day=days.get(summary.day);if(!day){day={label:summary.day,parts:new Map()};days.set(summary.day,day)}const entry=summary.entries.find(x=>x.teamId===id);if(entry)day.parts.set(summary.stageId,{delta:entry.points||0,played:true,missing:entry.points==null})}
 return [...days.values()].sort((a,b)=>a.label.localeCompare(b.label)).map(d=>({label:d.label,date:d.label,played:[...d.parts.values()].some(x=>x.played),delta:[...d.parts.values()].some(x=>x.missing)?null:[...d.parts.values()].reduce((n,x)=>n+x.delta,0)}));
}
if(typeof module!=='undefined')module.exports={scoreTimeline};

function rankMovements(t,kind,stage,rows){
 const label=latestCompletedMatchDay(t,stage);if(!label)return {};
 const deltas=new Map(),after=[];
 for(const row of rows){
  const line=scoreTimeline(t,kind,row.id,stage),day=line.filter(p=>p.date===label),later=line.filter(p=>p.date>label);
  if(!Number.isFinite(row.total)||[...day,...later].some(p=>p.delta===null))return {};
  deltas.set(row.id,day.reduce((sum,p)=>sum+p.delta,0));
  after.push({id:row.id,total:row.total-later.reduce((sum,p)=>sum+p.delta,0)});
 }
 const before=after.map(r=>({id:r.id,total:r.total-deltas.get(r.id)}));
 const rank=(list,id)=>1+list.filter(r=>r.total>list.find(x=>x.id===id).total).length;
 return Object.fromEntries(after.map(r=>[r.id,{before:rank(before,r.id),after:rank(after,r.id),change:rank(before,r.id)-rank(after,r.id),label}]));
}

if(typeof module!=='undefined')module.exports={scoreTimeline,rankMovements};

// Qualification always uses the complete competitive board, independent of display filters.
function finalStage(t,stage){
 const last=t.stages.at(-1);
 return !!last&&last.id===stage&&/^(?:总?决赛|總?決賽|grand final|finals?)$/i.test(last.name?.trim());
}
function finalProgress(t,stage){
 if(t.type!=='team'||!finalStage(t,stage))return null;
 const games=(t.schedule||[]).filter(m=>m.stageId===stage&&m.state!=='cancelled');
 const played=games.filter(m=>m.state==='completed').length;
 const field=[...(t.statistics[stage]?.competitive?.team||[])].sort((a,b)=>b.total-a.total);
 const gap=played&&field.length>1&&field.every(r=>r.games>0&&Number.isFinite(r.total))?field[0].total-field[1].total:null;
 return {played,total:games.length,gap,ended:!!t.archived||!!games.length&&played===games.length,leader:field[0]?.name};
}
if(typeof module!=='undefined')module.exports.finalProgress=finalProgress;
function qualificationMap(t,kind,stage){
 if(stage==='all'||(t.type==='team'?'team':'player')!==kind||finalStage(t,stage))return null;
 const index=t.stages.findIndex(s=>s.id===stage);
 if(index<0)return null;
 const rows=t.statistics[stage]?.competitive?.[kind]||[];
 const next=t.stages[index+1];
 let count=t.stages[index].advanceCount||0;
 // For legacy stages without a cutoff, only infer a complete, verifiable top group.
 if(!count&&next&&kind==='team'){
  const advanced=new Set((t.statistics[next.id]?.competitive?.team||[]).map(r=>r.id));
  const ordered=[...rows].sort((a,b)=>b.total-a.total);
  const n=advanced.size;
  if(n&&n<rows.length&&ordered[n-1].total>ordered[n].total&&
     ordered.every((r,i)=>r.games>0&&advanced.has(r.id)===(i<n)))count=n;
 }
 if(!count||!rows.length)return null;
 return {count,rows:Object.fromEntries(rows.map(r=>[r.id,{pending:!r.games,rank:1+rows.filter(x=>x.total>r.total).length,qualified:r.games>0&&1+rows.filter(x=>x.total>r.total).length<=count}]))};
}
if(typeof module!=='undefined')module.exports.qualificationMap=qualificationMap;

function scoreSeries(t,kind,id,stage='all',metric='raw'){
 const competitive=metric==='competitive'&&stage!=='all';
 const row=t.statistics[stage]?.[competitive?'competitive':'raw']?.[kind]?.find(r=>r.id===id);
 const carry=competitive?(row?.carry??0):0;
 let total=carry;
 const points=scoreTimeline(t,kind,id,stage).map(p=>{total=p.delta==null||total==null?null:total+p.delta;return {...p,total}});
 const expected=row?.total??null;
 return {points,carry,competitive,expected,total,difference:expected==null||total==null?null:expected-total};
}
if(typeof module!=='undefined')module.exports.scoreSeries=scoreSeries;

// Live standings use persisted stage settlement values; never recompute a ratio here.
function teamBoardContext(t,requested='live',requestedMetric){
 const ids=(t.stages||[]).map(s=>s.id);
 const current=ids.includes(t.currentStage)?t.currentStage:[...ids].reverse().find(id=>(t.statistics[id]?.competitive?.team||[]).length)||ids[0];
 const live=requested==='live'||requested==='all';
 const stage=live?current:requested;
 const metric='competitive';
 const rows=t.statistics[stage]?.[metric]?.team||[];
 const active=new Set(rows.map(r=>r.id)),earlier=ids.slice(0,ids.indexOf(stage)),eliminated=[];
 if(live)for(const team of t.teams||[]){
  if(active.has(team.id))continue;
  for(const id of [...earlier].reverse()){
   const row=t.statistics[id]?.competitive?.team?.find(r=>r.id===team.id);
   if(row){eliminated.push({...row,stageId:id,stageName:t.stages.find(s=>s.id===id).name});break;}
  }
 }
 // Later stages outrank earlier ones. Equal totals tie only within a stage.
 eliminated.sort((a,b)=>ids.indexOf(b.stageId)-ids.indexOf(a.stageId)||b.total-a.total||
  (a.name||a.id).localeCompare(b.name||b.id,'zh-CN'));
 eliminated.forEach((row,i)=>{
  const previous=eliminated[i-1];
  row.displayRank=previous&&previous.stageId===row.stageId&&previous.total===row.total
   ?previous.displayRank:rows.length+i+1;
 });
 const finished=Boolean(t.archived||(t.historical&&current===ids.at(-1)&&(t.schedule||[]).length&&(t.schedule||[]).every(m=>m.state==='completed'||m.state==='cancelled')));
 return {stage,metric,rows,live,eliminated,finished};
}
if(typeof module!=='undefined')module.exports.teamBoardContext=teamBoardContext;

function nextMatchDay(t,today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())){
 const schedule=t.schedule||[];
 if(t.archived||(t.historical&&schedule.length&&schedule.every(m=>['completed','cancelled'].includes(m.state))))return {state:'finished',matches:[]};
 const pending=schedule.filter(m=>m.state==='scheduled'&&m.date>=today).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
 if(!pending.length)return {state:'empty',matches:[]};
 const date=pending[0].date;
 return {state:date===today?'today':'next',date,matches:schedule.filter(m=>m.date===date&&m.state!=='cancelled').slice().sort((a,b)=>(a.time||'').localeCompare(b.time||'')||String(a.table||'').localeCompare(String(b.table||''))||(a.number||0)-(b.number||0))};
}
if(typeof module!=='undefined')module.exports.nextMatchDay=nextMatchDay;

function latestCompletedMatchDay(t,stage='all'){
 const days=new Map();
 for(const m of t.schedule||[]){if(m.state==='cancelled')continue;const list=days.get(m.date)||[];list.push(m);days.set(m.date,list)}
 const resultDays=[...new Set((t.results||[]).filter(m=>stage==='all'||m.stageId===stage).map(m=>m.date).concat((t.dailySummaries||[]).filter(m=>stage==='all'||m.stageId===stage).map(m=>m.day)))];
 return resultDays.filter(day=>!days.has(day)||days.get(day).every(m=>m.state==='completed')).sort().at(-1);
}
if(typeof module!=='undefined')module.exports.latestCompletedMatchDay=latestCompletedMatchDay;
