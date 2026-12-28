'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {R}=require('../src/controller'),{blank,storage}=require('../src/save');
const {artwork,env,memory}=require('./fixture.cjs');
const {fit}=require('../src/interface');
const demo=require('../web/tray');

function stored(level,moves,opts={}){
  const save=blank(),io=memory();
  save.current=level;save.version=opts.version||5;
  save.prefs.calm=!!opts.calm;save.stars.fill(3,0,level);
  save.seen=['pair','lid','ice','wheel','trio','coal'];
  save.runs[level]={board:R.levels[level].board,moves:moves.slice(),usedHint:false,undone:false};
  if(opts.oldFeedLength)save.runs[level].oldFeedLength=opts.oldFeedLength;
  storage(io,R).write(save);return io;
}
const status=e=>e.session.snapshot().stage;
const saveFrame=(e,name)=>e.shoot(path.resolve(__dirname,'../docs/screens/tray-'+name+'.png'));
const click=(e,x,y)=>{
  const f=fit(e.view,'play'),px=f.x+x*f.sx,py=f.y+y*f.sy;
  e.session.down(px,py,47);e.session.up(px,py,47);
};
const oneTick=()=>new Promise(ok=>setImmediate(ok));
module.exports=async function verify(){
  const images=await artwork(),view={width:363,height:785,top:82,bottom:31};
  const n=demo.stage-1;
  const replay=R.replay(n,demo.moves,0,demo.oldFeedLength,demo.manualTrayLength);
  assert.deepEqual(replay.catchUp.start.fill,[10,10,0,0]);
  assert.deepEqual(replay.catchUp.start.saucers,[null,1,26,null,29]);
  assert.deepEqual(replay.catchUp.steps.map(v=>v.id),[1]);
  assert.deepEqual(replay.s.fill,[10,11,0,0]);
  assert.deepEqual(replay.s.saucers,[null,null,26,null,29]);
  const result=R.pick(replay.s,19);
  assert.deepEqual(result.steps.map(m=>m.id),[19,26,29]);
  assert.deepEqual(result.steps.map(m=>m.from),[-1,2,4]);
  assert.deepEqual(result.n.fill,[10,14,0,0]);
  assert.equal(result.n.saucers.filter(id=>id!=null).length,0);
  assert.equal(result.n.parked,replay.s.parked);
  for(const calm of [false,true]){
    const io=stored(n,demo.moves,{version:4,calm,oldFeedLength:demo.oldFeedLength});
    let e=env(images,{io,view});e.tap('start',false);
    assert(e.session.snapshot().active);
    assert.deepEqual(status(e),replay.catchUp.start);
    if(!calm){
      saveFrame(e,'before');e.frame(196);saveFrame(e,'flight');
      assert(e.session.snapshot().note.includes('自动补签'));
    }
    e.settle();assert.deepEqual(status(e),replay.s);
    assert.equal(e.session.snapshot().progress.runs[n].moves.length,demo.moves.length);
    if(!calm)saveFrame(e,'corn');
    // The two wings cannot be taken by tapping their saucers early.
    click(e,470,810);click(e,819,810);e.settle();assert.deepEqual(status(e),replay.s);
    assert(!e.session.hitList().some(v=>v.id===26||v.id===29));
    e.session.destroy();e=env(images,{io,view});e.tap('start',false);
    assert(!e.session.snapshot().active,'restored auto transfer repeated');
    assert.deepEqual(status(e),replay.s);
    e.tap(19,false);e.frame(1200);
    assert.deepEqual(status(e),result.steps[0].n);
    e.frame(1200);assert.deepEqual(status(e),result.steps[1].n);
    e.settle();assert.deepEqual(status(e),result.n);
    assert.equal(e.session.snapshot().progress.runs[n].moves.length,demo.moves.length+1);
    if(!calm)saveFrame(e,'wings');
    e.tap('undo');assert.deepEqual(status(e),replay.s);
    // A queued plate tap must follow the two automatic wings.
    e.tap(19,false);e.frame(1200);
    const wing=require('../src/paint')(null,R,null,{width:1254},null,'').position(R.levels[n].pieces[23],status(e));
    click(e,wing.x,wing.y);e.settle();
    assert.deepEqual(status(e),R.pick(result.n,23).n);
    assert.deepEqual(e.session.snapshot().progress.runs[n].moves.slice(-2),[19,23]);
    e.tap('undo');e.tap('undo');assert.deepEqual(status(e),replay.s);
    e.tap(19,false);e.frame(1200);e.frame(25);e.session.hide();e.session.destroy();
    e=env(images,{io,view});e.start();assert.deepEqual(status(e),result.n);
    e.tap('undo');assert.deepEqual(status(e),replay.s);
    e.tap('hint');assert.equal(status(e).where[e.session.snapshot().highlight],0);
    e.session.destroy();
  }
  const scenarios=[
    [8,[1,11,13,0,5,6],18,[0,5]],
    [9,[0,1,8,18,17,7,9,22,21,19,12,20,23,24,27,2,4,3,29,30,28,31,32,5],10,[20,24,17,3]],
    [22,[4,11,0,12,1,15,16,7,8,9,22,3,24,13,2,25,26,21],19,[7]],
    [20,[0,7,1,13,14,12,16,11,15,21,22,24,25,23,26,2,10,3,4,29,30,34,19,20,36,28,27,8,5,6,17,9,31,18,32,33,37,35],38,[30]]
  ];
  for(const [level,log,id,auto] of scenarios){
    const io=stored(level,log),e=env(images,{io,view});e.start();
    const initial=status(e),turn=R.pick(initial,id);
    assert.deepEqual(turn.steps.slice(1).map(m=>m.id),auto);
    if(level===8)assert(turn.steps[1].complete&&turn.steps[2].pos===0);
    if(level===22)assert(turn.steps[1].lifted.length);
    e.tap(id);assert.deepEqual(status(e),turn.n);
    if(level===20){
      assert.equal(e.session.snapshot().modal,'won');assert.equal(e.session.snapshot().stars,3);
      assert.equal(e.soundEvents.filter(x=>x==='win').length,1);
    }else{e.tap('undo');assert.deepEqual(status(e),initial)}
    e.session.destroy();
  }
  // An opened seat immediately accepts a parked shrimp, once, without
  // changing the player's other orders or spending a hint.
  let e=env(images,{view});e.start();e.tap(3);assert.equal(status(e).where[3],1);
  e.tap('unlock:2');await oneTick();assert(e.session.snapshot().active);e.settle();
  assert.equal(status(e).where[3],2);assert.equal(R.count(status(e),2),1);
  assert.deepEqual(e.session.snapshot().progress.runs[0].moves,[3,-3]);
  e.tap('undo');assert(status(e).open[2]);assert.equal(status(e).where[3],0);
  e.session.destroy();
  const coal=[0,2,10,1,5,6,18,17,21,19,22,8,7,6,3,4,26,4,18,9,20,30,29,9,27,16,32,15,33,5,20,31,25,28,40,39,41];
  const saved=stored(25,coal,{version:4});e=env(images,{io:saved});e.start();
  // A reachable side plate makes this old coal run recoverable two taps sooner.
  assert(e.session.status().includes('免费撤回 2 步'));
  for(let i=2;i>0;i--){assert(e.session.hitList().some(b=>b.label==='免费撤回'));e.tap('undo')}
  assert(!e.session.snapshot().progress.runs[25].undone);
  const solution=R.solve(status(e),1100).plan;assert(solution);
  for(const id of solution)e.tap(id);
  assert.equal(e.session.snapshot().stars,3);e.session.destroy();
  return {cornFromSecond:true,wingsFrom:[3,5],maxConsecutive:4,queue:true,automaticWin:true,unlock:true,
    restore:true,reducedMotion:true,undo:true,legacyCoalRecovery:true};
};
if(require.main===module)module.exports().then(console.log).catch(err=>{console.error(err);process.exitCode=1});
