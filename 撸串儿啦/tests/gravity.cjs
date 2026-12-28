'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const F=require('../src/flow'),{R}=require('../src/controller');
const {blank,storage}=require('../src/save');
const {artwork,env,memory}=require('./fixture.cjs');
const {left,right}=require('../web/gravity');

const cases=[
  {demo:left,ids:[1,0,5,6],plate:8,types:[6,7],target:20,x:[150,310],tray:[1,0,5,6,null],fill:[0,0,0,0]},
  {demo:right,ids:[0,1,7,8],plate:7,types:[1,1],target:17,x:[510,690],tray:Array(5).fill(null),fill:[2,2,0,0]}
];
function check(test,s){
  const {plate,types,x,fill,tray}=test;
  assert.deepEqual(s.fill,fill);assert.deepEqual(s.saucers,tray);
  const b=s.sites.find(d=>d.p===plate);
  assert(b&&b.x>=x[0]&&b.x<=x[1]&&b.y>=F.lid+b.r&&b.y<325);
  assert.equal(s.next,plate+1);assert.equal(s.table.length,7);
  assert.deepEqual(R.remaining(s,plate).map(o=>o.type),types);
  for(const o of R.remaining(s,plate))assert.equal(R.blocked(s,o.id),'');
  assert.equal(R.visible(s).length,plate===8?18:15);
  assert(R.solve(s,1100).plan);
}
function track(n,before,move){
  const pass=F.advance(R.levels[n],before.sites,move.removed,true,before.next,move.food);
  assert.deepEqual(pass.sites,move.n.sites);
  assert.deepEqual(pass.arrivals,move.arrivals);
  // A plate that changes sides has to clear the intervening rims at every
  // intermediate point, including frames between the 120 Hz physics samples.
  for(let i=0;i<pass.steps.length*3-2;i++){
    const bodies=F.sample(pass.steps,i/((pass.steps.length-1)*3));
    for(const [j,b] of bodies.entries()){
      assert(b.x>=F.left+b.r-.01&&b.x<=F.right-b.r+.01);
      for(const a of bodies.slice(j+1))assert(Math.hypot(b.x-a.x,b.y-a.y)>b.r+a.r);
    }
  }
  return pass;
}
function upgraded(test,images){
  const n=test.demo.stage-1,save=blank(),io=memory(),board=R.levels[n].board;
  save.version=5;save.current=n;save.stars.fill(3,0,n);save.seen=['lid','pair'];
  save.runs[n]={moves:test.ids,board};
  storage(io,R).write(save);
  let e=env(images,{io});e.start();
  const s=e.session.snapshot().stage;
  check(test,s);assert.deepEqual(e.session.snapshot().progress.stars,save.stars);
  assert.equal(e.session.snapshot().progress.runs[n].oldGravityLength,test.ids.length);
  const picked=R.pick(s,test.target);assert(picked);
  e.tap(test.target);assert.deepEqual(e.session.snapshot().stage,picked.n);
  e.session.destroy();e=env(images,{io});e.start();
  assert.deepEqual(e.session.snapshot().stage,picked.n);
  e.tap('undo');assert.deepEqual(e.session.snapshot().stage,s);
  e.tap('undo');
  const less=test.ids.slice(0,-1);
  assert.deepEqual(e.session.snapshot().stage,R.replay(n,less,0,0,0,less.length).s);
  e.session.destroy();
}
function geometry(){
  // The only free centre is a fraction of a pixel wide, off the sample grid.
  const r=145,origin={p:3,x:680,y:-45,a:0,r};
  const rims=[{x:160.3,y:145,r:153},{x:776.4,y:145,r:153}];
  const exact=F.landing(rims,origin);
  assert(exact&&exact.x>=468.299&&exact.x<=468.401);
  assert.equal(F.landing([rims[0],{...rims[1],x:776.2}],origin),null);
  // A clear floor behind a solid row is not a reachable pocket.
  const wall=[160,470,780].map((x,p)=>({x,p,r:145,y:253}));
  assert.equal(F.landing(wall,origin),null);
  const arc={x:160,y:442,r:145};
  assert(F.landing([arc,{x:617,y:280,r:145}],origin));
  const start=[{p:0,x:330,y:170,r,a:0},{p:1,x:330,y:485,r,a:0}];
  const frames=[start],end=F.dropLoose(start,frames);
  assert.equal(end[1].y,F.floor-r);assert.equal(end[0].y,end[1].y-2*r-F.gap);
  assert(frames.every(t=>t[1].y-t[0].y>=2*r+F.gap-.01));
  assert.equal(F.dropLoose(end),end);
}
async function verify(){
  geometry();
  const images=await artwork();
  for(const test of cases){
    const {demo}=test,n=demo.stage-1;
    const before=R.replay(n,demo.moves).s,move=R.pick(before,demo.focus);
    assert.deepEqual(move.arrivals,[test.plate-1,test.plate]);
    const pass=track(n,before,move);
    const part=pass.segments.at(-1),body=pass.steps[part.start].at(-1);
    if(demo===left)assert(body.x>630&&move.n.sites.at(-1).x<310);
    check(test,move.n);check(test,R.replay(n,test.ids).s);
    if(demo===left)assert(R.replay(n,[5,6,1,0]).s.table.includes(test.plate));
    const view=demo===left?{width:441,height:902}:{width:338,height:718};
    for(const calm of [false,true]){
      const shoot=(e,k)=>{if(!calm)e.shoot(path.join(__dirname,'../docs/screens/gravity-'+demo.stage+'-'+k+'.png'))};
      let e=env(images,{level:n,calm,view});e.start();
      for(const id of demo.moves)e.tap(id);
      assert.deepEqual(e.session.snapshot().stage,before);shoot(e,'before');
      e.tap(demo.focus,false);
      if(!calm){e.frame(demo===left?935:680);assert(e.session.snapshot().active);shoot(e,'moving')}
      e.settle();assert.deepEqual(e.session.snapshot().stage,move.n);shoot(e,'after');
      e.tap('undo');assert.deepEqual(e.session.snapshot().stage,before);
      e.tap(demo.focus,false);e.frame(calm?8:380);e.session.hide();
      const io=e.io;e.session.destroy();
      e=env(images,{view,io});e.start();assert.deepEqual(e.session.snapshot().stage,move.n);
      e.tap(test.target);assert.deepEqual(e.session.snapshot().stage,R.pick(move.n,test.target).n);
      e.session.destroy();
    }
    upgraded(test,images);
  }
  // The 17th item can be taken without clearing its plate. That tap should
  // resume the delayed two-piece delivery without shifting any other plates.
  const held=R.replay(12,[0,1]).s;
  assert.equal(R.visible(held).length,17);assert.equal(held.next,7);
  const resume=R.pick(held,14);
  assert(!resume.emptied);assert.deepEqual(resume.arrivals,[7]);
  assert.equal(R.visible(resume.n).length,18);
  assert.deepEqual(held.sites,resume.n.sites.slice(0,-1));track(12,held,resume);
  let e=env(images,{level:12});e.start();
  e.tap(0);e.tap(1);
  const io=e.io;e.session.destroy();e=env(images,{io});e.start();
  assert(e.session.status().includes('再取 1 块可补盘'));
  e.tap(14);assert.deepEqual(e.session.snapshot().stage,resume.n);
  e.tap('undo');assert.deepEqual(e.session.snapshot().stage,held);e.session.destroy();

  // A moving neighbour gave way on the last tick of this stage-18 slide.
  const loose=R.replay(17,[0,8,1,7,11]).s,fall=R.pick(loose,12);
  const settled=track(17,loose,fall).sites.find(d=>d.p===7);
  assert(settled.y>470);
  assert.equal(F.dropLoose(fall.n.sites),fall.n.sites);
  return {left:6,right:7,legacyRestores:2,midFlightResume:true,capacityRetry:13,lateFall:18,narrowEntry:true};
}
module.exports=verify;
if(require.main===module)verify().then(console.log).catch(e=>{console.error(e);process.exitCode=1});
