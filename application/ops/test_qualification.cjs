const assert=require('node:assert/strict');
const {qualificationMap:q}=require('../static/trend-data.js');
const t={type:'personal',stages:[{id:'regular',advanceCount:2}],statistics:{regular:{competitive:{player:[{id:'a',total:100,games:1},{id:'b',total:50,games:1},{id:'c',total:50,games:1},{id:'d',total:0,games:0}]}}}};
assert.deepEqual(Object.values(q(t,'player','regular').rows).map(r=>r.qualified),[true,true,true,false]);
assert.equal(q(t,'team','regular'),null);assert.equal(q(t,'player','all'),null);assert.equal(q({...t,type:'team'},'player','regular'),null);
assert.equal(q({...t,stages:[{id:'regular',advanceCount:0}]},'player','regular'),null);
console.log('Qualification tie, no-games, event-kind and unset-cutoff checks passed');

assert.equal(q(t,'player','regular').rows.d.pending,true);
assert.equal(q(t,'player','regular').rows.a.pending,false);
const zero={...t,statistics:{regular:{competitive:{player:[{id:'a',total:0,games:0},{id:'b',total:0,games:0}]}}}};
assert(Object.values(q(zero,'player','regular').rows).every(r=>r.rank===1&&r.pending));

const s4={type:'team',stages:[{id:'regular',advanceCount:4}],statistics:{regular:{competitive:{team:[{id:'b',total:690,games:2},{id:'a',total:450,games:2},{id:'e',total:0,games:0},{id:'f',total:0,games:0},{id:'c',total:-100,games:2},{id:'d',total:-1040,games:2}]}}}};
const cut=q(s4,'team','regular');const entries=Object.values(cut.rows);assert.deepEqual(entries.map(r=>r.rank),[1,2,3,3,5,6]);assert.equal(entries.findIndex((r,i)=>i>0&&entries[i-1].rank<=cut.count&&r.rank>cut.count),4);

// A verified next-stage field can supply a missing cutoff, but never change settlement data.
const {finalProgress}=require('../static/trend-data.js');
const event={type:'team',stages:[{id:'s',name:'半决赛',advanceCount:0},{id:'f',name:'决赛',advanceCount:2}],
 statistics:{s:{competitive:{team:[{id:'a',total:50,games:2},{id:'c',total:-10,games:2},{id:'b',total:0,games:2}]}},
 f:{competitive:{team:[{id:'b',total:-30,games:1,name:'B'},{id:'a',total:25,games:1,name:'A'}]}}},
 schedule:['completed','scheduled','cancelled'].map(state=>({state,stageId:'f'}))};
const before=JSON.stringify(event);
assert.equal(q(event,'team','s').count,2);
assert.equal(q(event,'team','f'),null);
assert.deepEqual(finalProgress(event,'f'),{played:1,total:2,gap:55,ended:false,leader:'A'});
assert.equal(finalProgress(event,'s'),null);
assert.equal(JSON.stringify(event),before);
event.statistics.s.competitive.team[1].total=0;
assert.equal(q(event,'team','s'),null);
event.statistics.s.competitive.team[1].total=2;
assert.equal(q(event,'team','s'),null);
event.statistics.f.competitive.team[0].total=25;
event.schedule[1].state='completed';
assert.equal(finalProgress(event,'f').gap,0);
assert.equal(finalProgress(event,'f').ended,true);
event.schedule=[];
assert.equal(finalProgress(event,'f').gap,null);
