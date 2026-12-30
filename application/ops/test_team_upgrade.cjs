const assert=require('node:assert/strict');
const {teamRecord,zoneFor}=require('../static/team-upgrade.js');
function result(stageId,id,ours,theirs){
 return {stageId,id,seats:[{teamId:'a',playerId:'p',teamPoints:ours},{teamId:'b',playerId:'q',teamPoints:theirs}]};
}
const games=[result('semi',1,120,200),result('semi',2,100,-50),result('final',3,null,10)];
const snapshot=JSON.stringify(games);
const {members,rivals}=teamRecord(games,'a','semi');
assert.deepEqual(members.get('p'),{count:2,total:220});
assert.equal(rivals[0].gap,70);
assert.equal(rivals[0].ahead,1);
assert.equal(rivals[0].meetings.length,2);
assert.equal(teamRecord(games,'a','all').rivals[0].gap,null);
assert.equal(teamRecord(games,'a','all').members.get('p').total,null);
assert.equal(teamRecord(games,'x','all').games.length,0);
assert.equal(JSON.stringify(games),snapshot);
const q={rows:{a:{qualified:true},b:{qualified:false},c:{pending:true}}};
assert.equal(zoneFor(q,'b')[1],'线外');
assert.equal(zoneFor(q,'c'),null);
assert.equal(zoneFor(null,'b'),null);
q.confirmed=true;
assert.equal(zoneFor(q,'b')[1],'已止步');
assert.equal(zoneFor(q,'a',true)[1],'压线晋级');
console.log('Team review, stage isolation and confirmed qualification labels passed');
