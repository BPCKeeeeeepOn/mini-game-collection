'use strict';
const {R}=require('../src/controller');
const {blank,storage}=require('../src/save');
const {artwork,env,memory}=require('./fixture.cjs');
const sample=require('../web/swap');
const path=require('path'),assert=require('node:assert/strict');
const n=sample.stage-1,pepper=[2,2,2],beef=[0,0,0],wing=[7,7,7];
function previous(index,moves){
  const value=blank(),io=memory();
  value.version=2;value.current=index;value.stars.fill(3,0,index);
  value.runs[index]={board:R.levels[index].board,moves,usedHint:false,undone:false};
  storage(io,R).write(value);
  return io;
}
module.exports=async function check(){
  const images=await artwork(),view={width:415,height:846};
  const snap=(e,k)=>e.shoot(path.resolve(__dirname,'../docs/screens/swap-'+k+'.png'));
  const legacy=[4,12,11,13,0,1,2,3,20,0,2,21,14,18,22,7,8,19,23,27,3,5,6,1,19,24,28,23,26];
  const full=legacy.concat(sample.focus);
  const before=R.replay(n,legacy,legacy.length,legacy.length,legacy.length).s;
  // A new tap after resuming uses current gravity. A save already containing
  // that tap replays the old fall first, then settles at its own boundary.
  const after=R.replay(n,full,legacy.length,legacy.length,legacy.length,legacy.length).s;
  const restored=R.replay(n,full,full.length,full.length,full.length,full.length).s;
  for(const k of ['table','saucers','recipe','where','fill','finished','open'])
    assert.deepEqual(restored[k],after[k]);
  assert.deepEqual(before.recipe,[beef,wing,null,null]);assert.equal(R.count(before,1),2);
  assert.deepEqual(R.nextTicket(before,1),pepper);
  assert.deepEqual(R.nextTicket(before,0),pepper);
  assert.equal(before.reserve.flat().length,1);
  assert.deepEqual(after.recipe,[beef,pepper,null,null]);assert.equal(after.reserve.flat().length,0);
  assert.deepEqual(after.table,[3,5,6,10]);assert.equal(R.made(after),8);
  assert.equal(R.count(after,1),0);assert.equal(R.count(after,0),0);assert.equal(R.ready(after).length,0);
  assert.equal(R.visible(after).length,6);assert.equal(R.pick(after,sample.focus),null);
  const other=R.replay(n,sample.moves.concat(9,10,15)).s;
  assert.deepEqual(other.recipe,[pepper,wing,null,null]);assert.equal(R.count(other,1),2);
  assert.deepEqual(R.nextTicket(other,1),null);
  const keepPartial=R.replay(n,sample.moves.concat(9,sample.focus)).s;
  assert.equal(R.count(keepPartial,0),1);assert.deepEqual(keepPartial.recipe,[beef,pepper,null,null]);
  for(const calm of [false,true]){
    const io=previous(n,legacy);
    let e=env(images,{io,view});
    if(calm){e.tap('settings');e.tap('pref:calm');e.tap('goHome')}
    e.start();assert.deepEqual(e.session.snapshot().stage,before);
    if(!calm)snap(e,'before');
    e.tap('orders');assert(e.session.status().includes('第2签接青椒'));e.tap('closeOrders');
    e.tap(sample.focus,false);
    if(!calm){
      e.frame(420);snap(e,'complete');
      e.frame(275);snap(e,'leaving');
      e.frame(198);snap(e,'arriving');
    }
    e.settle();assert.deepEqual(e.session.snapshot().stage,after);
    assert(e.session.status().includes('牛肉0/3、青椒0/3'));
    if(!calm)snap(e,'after');
    e.tap('undo');assert.deepEqual(e.session.snapshot().stage,before);
    e.tap(sample.focus,false);e.frame(calm?38:450);e.session.hide();e.session.destroy();
    e=env(images,{io,view});e.start();assert.deepEqual(e.session.snapshot().stage,after);
    e.tap(25);assert.equal(R.count(e.session.snapshot().stage,1),1);
    assert.equal(e.session.snapshot().stage.saucers.filter(x=>x!==null).length,0);
    e.tap(16);e.tap(17);
    assert.deepEqual(e.session.snapshot().stage.recipe,[beef,null,null,null]);
    if(!calm)snap(e,'idle');
    e.tap(15);e.tap(9);e.tap(10);assert.equal(e.session.snapshot().modal,'won');
    e.session.destroy();
  }
  // Upgrade while the previous renderer was still showing the checked wing.
  const saved=previous(n,full);
  let e=env(images,{io:saved,view});e.start();
  assert.deepEqual(e.session.snapshot().stage,restored);
  assert.equal(e.session.snapshot().progress.stars.reduce((a,b)=>a+b),15);
  e.tap('undo');assert.deepEqual(e.session.snapshot().stage,before);
  e.tap(sample.focus);e.tap(25);e.session.destroy();
  e=env(images,{io:saved,view});e.start();assert.equal(R.count(e.session.snapshot().stage,1),1);
  e.session.destroy();
  // Reconstruct the original parking cost, then let the new automatic
  // transfer take the pepper as soon as the second skewer is active.
  const parked=previous(n,full.concat(25));
  e=env(images,{io:parked,view});e.start();
  assert.equal(e.session.snapshot().stage.parked,after.parked+1);
  assert.equal(e.session.snapshot().stage.saucers[0],null);
  assert.deepEqual(R.ready(e.session.snapshot().stage),[]);
  assert.equal(R.count(e.session.snapshot().stage,1),1);
  e.session.destroy();e=env(images,{io:parked,view});e.start();
  assert.equal(R.count(e.session.snapshot().stage,1),1);assert(!R.ready(e.session.snapshot().stage).length);
  e.tap('undo');assert.deepEqual(e.session.snapshot().stage,restored);e.session.destroy();
  return {stage:n+1,completed:8,targets:['牛肉','青椒'],migrated:true,undo:true,parked:true,calm:true,otherOrder:true};
};
if(require.main===module)module.exports().then(console.log).catch(err=>{console.error(err);process.exitCode=1});
