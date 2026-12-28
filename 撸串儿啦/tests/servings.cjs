'use strict';
const assert=require('node:assert/strict');
const {R}=require('../src/controller');
const {createRules}=require('../src/rules');
const {fit}=require('../src/interface');
const {blank,storage}=require('../src/save');
const {artwork,env,memory}=require('./fixture.cjs');
const definitions=require('../src/levels');
module.exports=async function servings(){
  const images=await artwork(),state=e=>e.session.snapshot().stage;
  const report={plates:0,repeated:0,pure:0,mixed:0,refill:0,wheel:0,ice:0};
  for(const L of R.levels)for(const [p,plate] of L.plates.entries()){
    report.plates++;
    if(!plate.some(o=>o.repeated))continue;
    report.repeated++;
    if(p>=6)report.refill++;
    if(L.wheels.includes(p))report.wheel++;
    if(L.ice[p]!=null&&plate[L.ice[p]].repeated)report.ice++;
    if(plate.every(o=>o.type===plate[0].type))report.pure++;else report.mixed++;
  }
  assert(Object.values(report).every(n=>n>0));
  for(const [level,group] of [[3,'000'],[4,'177'],[6,'0044'],[8,'55566']])
    assert(definitions[level-1].dishes.some(d=>[...d].sort().join('')===group));
  for(const bad of ['0','000000',' 1','91','00']){
    const first=definitions[0],dishes=first.dishes.slice();dishes[0]=bad;
    assert.throws(()=>createRules([{...first,dishes}]));
  }

  // Three identical sausages belong to three distinct slots. Touch the
  // centre one first, resume, clear in reverse order, then undo the refill.
  let e=env(images,{level:1});e.start();
  const [a,b,c]=R.levels[1].plates[1].map(o=>o.id);
  const prev=state(e);
  e.tap(b);assert.deepEqual(state(e).saucers,[b,null,null,null,null]);
  assert.deepEqual(R.remaining(state(e),1).map(o=>o.id),[a,c]);
  assert.deepEqual(state(e).table,prev.table);assert.equal(state(e).next,6);
  const io=e.io;e.session.destroy();e=env(images,{io});e.start();
  assert.deepEqual(state(e),R.replay(1,[b]).s);
  e.tap(c);const almost=state(e);
  assert.deepEqual(R.remaining(almost,1).map(o=>o.id),[a]);
  assert.equal(almost.next,6);
  e.tap(a);assert.equal(state(e).next,7);assert.deepEqual(state(e).removed,[1]);
  assert.deepEqual(state(e).table.slice(-1),[6]);
  assert.deepEqual(state(e).saucers,[b,c,a,null,null]);
  e.tap('undo');assert.deepEqual(state(e),almost);e.session.destroy();

  // Two wings can be tapped in quick succession. Repeating the first tap
  // during the flight must never take its identical neighbour.
  e=env(images,{level:6});e.start();
  const f=fit(e.view,'play'),hits=e.session.hitList();
  function press(id){
    const h=hits.find(v=>v.id===id);
    const x=f.x+(h.x+h.w/2)*f.sx,y=f.y+(h.y+h.h/2)*f.sy;
    e.session.down(x,y,3);e.session.up(x,y,3);
  }
  press(0);press(0);press(1);e.frame(1200);
  assert.equal(state(e).fill[0],1);assert.equal(state(e).where[1],0);assert.equal(state(e).next,6);
  e.settle();assert.equal(state(e).fill[0],2);assert.equal(state(e).next,8);
  assert.deepEqual(state(e).table.slice(-2),[6,7]);
  assert.deepEqual(e.session.snapshot().progress.runs[6].moves,[0,1]);e.session.destroy();

  // A mixed five-piece plate can send onions to the skewer and shrimp to
  // saucers independently. Only the last piece releases the next plate.
  e=env(images,{level:7});e.start();
  const five=R.levels[7].plates[4],onions=five.filter(v=>v.type===6),shrimp=five.filter(v=>v.type===5);
  assert.equal(onions.length,2);assert.equal(shrimp.length,3);
  for(const [i,o] of [onions[1],shrimp[1],onions[0],shrimp[2],shrimp[0]].entries()){
    e.tap(o.id);
    assert.equal(R.remaining(state(e),4).length,4-i);
    assert.equal(state(e).next,i<4?6:7);
    assert.equal(state(e).where[o.id],o.type===5?1:2);
    assert.equal(state(e).fill[0],i<2?1:2);
  }
  assert.equal(state(e).parked,3);e.session.destroy();

  // A frozen twin and the inactive position on a wheel remain individually
  // blocked even when their neighbour is identical and available.
  for(const [n,reason] of [[10,'ice'],[19,'wheel']]){
    e=env(images,{level:n});e.start();
    const [first,other]=R.levels[n].plates[0];assert.equal(first.type,other.type);
    assert.equal(R.blocked(state(e),other.id),reason);const opening=state(e);
    e.tap(other.id);assert.deepEqual(state(e),opening);
    e.tap(first.id);assert.equal(R.blocked(state(e),other.id),'');
    assert.equal(state(e).where[other.id],0);assert.equal(state(e).next,6);
    e.tap(other.id);assert.equal(state(e).next,n===10?8:7);e.session.destroy();
  }
  const old=blank(),older=memory();old.current=7;old.stars.fill(3,0,7);
  old.runs[0]={board:R.levels[0].previous.board,moves:[1,4,12],undone:false,usedHint:false};
  old.runs[7]={board:R.levels[7].previous.board,moves:[0,-3,-4],usedHint:true,undone:true};
  storage(older,R).write(old);const db=storage(older,R),m=db.read();
  assert.deepEqual(m.runs[0].moves,[1,4,12]);
  assert.equal(R.made(R.replay(0,m.runs[0].moves).s),1);
  assert.deepEqual(m.stars,old.stars);assert.equal(m.current,7);
  assert.deepEqual(m.runs[7].moves,[-3,-4]);assert.equal(m.runs[7].board,R.levels[7].board);
  assert(!m.runs[7].undone&&!m.runs[7].usedHint);assert(db.message());
  return {...report,singleTap:true,queuedTaps:true,refillUndo:true,previousBoardUpgrade:true};
};
if(require.main===module)module.exports().then(console.log).catch(e=>{console.error(e);process.exitCode=1});
