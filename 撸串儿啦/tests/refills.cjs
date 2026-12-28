'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const F=require('../src/flow'),{R}=require('../src/controller');
const {artwork,env}=require('./fixture.cjs');
const sample=require('../web/refill');
module.exports=async function verify(){
  const images=await artwork(),n=sample.stage-1,L=R.levels[n];
  const shot=(e,name)=>e.shoot(path.resolve(__dirname,'../docs/screens/refill-'+name+'.png'));
  const before=R.replay(n,sample.moves).s,move=R.pick(before,sample.focus);
  const after=move.n;
  // The corn/pepper plate used to wait for the beef to clear. It now
  // arrives one move earlier, with two more plates ready for this tap.
  assert.equal(before.next,11);assert.equal(before.table.length,7);
  assert.deepEqual(R.remaining(before,10).map(o=>o.type),[1,2]);
  assert.equal(before.fill[0],8);assert.equal(before.fill[1],5);
  assert.deepEqual(move.arrivals,[11,12]);assert.equal(move.removed,5);
  assert.deepEqual(after.table,[2,3,6,7,9,10,11,12]);
  assert.equal(R.made(after),3);assert.equal(R.lid(after,6),1);
  assert.deepEqual(after.saucers,[15,1,null,3,null]);
  assert.equal(R.visible(after).length,14);assert.equal(R.waiting(after),0);
  const shift=F.advance(L,before.sites,move.removed,true,before.next,move.food);
  assert.equal(shift.segments.length,3);
  assert.deepEqual(shift.sites,after.sites);
  const room=v=>Math.min(...v.map(b=>b.y-b.r))-F.lid;
  const oldRoom=room(shift.segments[0].sites),now=room(after.sites);
  assert(oldRoom>now&&now<90);
  for(let i=0;i<2;i++){
    const v=shift.segments[i],origin=F.source(L,v.next,v.sites);
    assert.deepEqual(F.landing(v.sites,origin),shift.segments[i+1].sites.at(-1));
  }
  for(const id of [27,28]){
    assert.equal(R.blocked(before,id),'shelf');assert(!R.blocked(after,id));
    assert.equal(R.pick(before,id),null);assert(R.pick(after,id).complete);
  }
  // The 18-piece limit cannot be exceeded by a cascade.
  for(const [count,expected] of [[14,2],[16,1],[17,0]]){
    const alt=F.advance(L,before.sites,move.removed,false,before.next,count);
    assert.equal(alt.arrivals.length,expected);assert.deepEqual(alt.sites,shift.segments[expected].sites);
  }
  // Rotation/animation may be turned off without changing the endpoints.
  let restored=0;
  for(const calm of [false,true]){
    const view={width:363,height:785,top:82,bottom:31};
    let e=env(images,{level:n,calm,view});e.start();
    for(const id of sample.moves)e.tap(id);
    const state=()=>e.session.snapshot().stage;
    assert.deepEqual(state(),before);
    if(!calm)shot(e,'start');
    e.tap(sample.focus,false);
    if(!calm){
      e.frame(310);assert(e.session.snapshot().active);e.frame(380);
      shot(e,'motion');
    }
    e.settle();assert.deepEqual(state(),after);
    if(!calm)shot(e,'landed');
    e.tap('orders');assert(e.session.status().includes('已上齐'));e.tap('closeOrders');
    e.tap('undo');assert.deepEqual(state(),before);
    e.tap(sample.focus,false);e.frame(calm?7:540);
    e.session.hide();const io=e.io;e.session.destroy();
    e=env(images,{view,io});e.start();assert.deepEqual(state(),after);restored++;
    assert.equal(e.session.hitList().filter(b=>b.id===27||b.id===28).length,2);
    e.tap(27);assert.equal(R.made(state()),4);assert.equal(R.lid(state(),6),0);
    e.tap(28);assert.equal(R.made(state()),5);
    if(!calm)shot(e,'two-orders');
    const rest=R.solve(state(),1100).plan;assert(rest);
    for(const id of rest)e.tap(id);
    assert.equal(e.session.snapshot().modal,'won');e.session.destroy();
  }
  return {level:sample.stage,previousPlates:shift.segments[0].sites.length,afterPlates:after.table.length,
    oldRoom:Math.round(oldRoom),remainingRoom:Math.round(now),arrivals:move.arrivals.length,
    newMatches:[R.names[L.pieces[27].type],R.names[L.pieces[28].type]],restored};
};
if(require.main===module)module.exports().then(console.log).catch(err=>{console.error(err);process.exitCode=1});
