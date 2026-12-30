const assert=require('node:assert/strict');
const {dailyCutoffs}=require('../static/trend-upgrade.js');
const lines=[[0,10,20,80],[0,30,20,10],[0,null,20,-50]].map((values,id)=>({
 id,total:values.at(-1),difference:0,points:values.map((total,i)=>({total,played:i!==0&&total!=null}))
}));
const qualification={count:2};
assert.deepEqual(dailyCutoffs(lines,qualification),[null,null,20,10]);
assert.deepEqual(dailyCutoffs(lines,null),[]);
assert.deepEqual(dailyCutoffs(lines,{count:3}),[]);
assert.deepEqual(dailyCutoffs(lines,{count:2,special:true}),[]);
lines[0].difference=50;
assert.deepEqual(dailyCutoffs(lines,qualification),[]);
console.log('Daily cutoff: waiting, tie, final order, special roster and discrepancies passed');
