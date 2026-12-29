const assert=require('node:assert/strict');
const {qualificationMap:q}=require('../static/trend-data.js');
const t={type:'personal',stages:[{id:'regular',advanceCount:2}],statistics:{regular:{competitive:{player:[{id:'a',total:100,games:1},{id:'b',total:50,games:1},{id:'c',total:50,games:1},{id:'d',total:0,games:0}]}}}};
assert.deepEqual(Object.values(q(t,'player','regular').rows).map(r=>r.qualified),[true,true,true,false]);
assert.equal(q(t,'team','regular'),null);assert.equal(q(t,'player','all'),null);assert.equal(q({...t,type:'team'},'player','regular'),null);
assert.equal(q({...t,stages:[{id:'regular',advanceCount:0}]},'player','regular'),null);
console.log('Qualification tie, no-games, event-kind and unset-cutoff checks passed');

assert.equal(q(t,'player','regular').rows.d.pending,true);
assert.equal(q(t,'player','regular').rows.a.pending,false);
const zero={...t,stages:[{id:'regular',advanceCount:1}],statistics:{regular:{competitive:{player:[{id:'a',total:0,games:0},{id:'b',total:0,games:0}]}}}};
assert(Object.values(q(zero,'player','regular').rows).every(r=>r.rank===1&&r.pending));

const s4={type:'team',stages:[{id:'regular',advanceCount:4}],statistics:{regular:{competitive:{team:[{id:'b',total:690,games:2},{id:'a',total:450,games:2},{id:'e',total:0,games:0},{id:'f',total:0,games:0},{id:'c',total:-100,games:2},{id:'d',total:-1040,games:2}]}}}};
const cut=q(s4,'team','regular');const entries=Object.values(cut.rows);assert.deepEqual(entries.map(r=>r.rank),[1,2,3,3,5,6]);assert.equal(entries.findIndex((r,i)=>i>0&&entries[i-1].rank<=cut.count&&r.rank>cut.count),4);

// Names, stage order and the next roster never determine the qualification cutoff.
const {stageProgress}=require('../static/trend-data.js');
const event={type:'team',stages:[{id:'s',name:'突围赛',advanceCount:0},{id:'f',name:'巅峰之战',advanceCount:2}],
 statistics:{s:{competitive:{team:[{id:'a',name:'A',total:50,games:2},{id:'c',name:'C',total:-10,games:2},{id:'b',name:'B',total:0,games:2}]}},
 f:{competitive:{team:[{id:'b',total:-30,games:1,name:'B'},{id:'a',total:25,games:1,name:'A'}]}}},
 schedule:[{stageId:'s',state:'completed'},...['completed','scheduled','cancelled'].map(state=>({state,stageId:'f'}))]};
const before=JSON.stringify(event);
assert.equal(q(event,'team','s'),null);
assert.equal(q(event,'team','f'),null);
assert.deepEqual(stageProgress(event,'f'),{name:'巅峰之战',played:1,total:2,gap:55,ended:false,leaders:['A']});
assert.equal(stageProgress(event,'s').ended,true);
assert.equal(JSON.stringify(event),before);
event.stages.reverse();
event.stages[0].name='决赛';
event.stages[0].advanceCount=1;
assert.equal(q(event,'team','f').count,1);
assert.equal(stageProgress(event,'f').gap,55);
event.stages[0].advanceCount=3;
assert.equal(q(event,'team','f'),null);
event.statistics.f.competitive.team[0].total=25;
assert.equal(stageProgress(event,'f').gap,0);
event.schedule[2].state='completed';
assert.equal(stageProgress(event,'f').ended,true);
assert.deepEqual(stageProgress(event,'f').leaders,['B','A']);
event.schedule[1].state=event.schedule[2].state='scheduled';
assert.equal(stageProgress(event,'f').gap,null);
assert.equal(stageProgress(event,'f').played,0);
event.schedule=[];
assert.equal(stageProgress(event,'f').ended,false);
assert.equal(stageProgress(event,'f').total,0);
assert.equal(stageProgress(event,'unknown'),null);
console.log('Custom stage progress, ties, cancellations and configured cutoffs passed');

// Actual settlements override a stale quota, including non-ranked selections.
const confirmed=ids=>q({...event,stages:[{id:'s',advanceCount:1,advancedIds:ids}]},'team','s');
assert.equal(confirmed(['a','b']).count,2);
assert.equal(confirmed(['a','b']).special,false);
assert.equal(confirmed(['a','c']).special,true);
assert.equal(confirmed(['a','c']).rows.b.qualified,false);
assert.equal(confirmed(['a','c']).rows.c.qualified,true);
assert.equal(confirmed(['a','b','c']),null);
const splitTie=q({...t,stages:[{id:'regular',advancedIds:['a','b']}]},'player','regular');
assert.equal(splitTie.special,true);
assert.equal(splitTie.rows.c.qualified,false);
