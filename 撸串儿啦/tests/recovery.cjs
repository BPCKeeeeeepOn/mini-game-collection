const assert=require('node:assert/strict');
const {storage,blank,available}=require('../src/save');
const {createAudio}=require('../src/audio');
const {createReward}=require('../src/reward');
const {R}=require('../src/controller');
const {artwork,env,memory}=require('./fixture.cjs');
async function sleepMicro(){return new Promise(ok=>setImmediate(ok))}
async function verify(){
  const io=memory(),db=storage(io,R);
  const p=db.read();assert.deepEqual(p,blank());p.stars[0]=3;p.current=1;
  assert(db.write(p));const temp=R.greedy(R.fresh(1));p.runs[1]={board:R.levels[1].board,moves:[temp],undone:false,usedHint:true};assert(db.write(p));
  const again=storage(io,R).read();assert.deepEqual(again,p);
  const keys=Object.keys(io.data).sort((a,b)=>JSON.parse(io.data[b]).revision-JSON.parse(io.data[a]).revision);
  const latest=io.data[keys[0]];
  io.data[keys[0]]=latest.slice(0,6);
  const rescue=storage(io,R);const old=rescue.read();
  assert.equal(old.stars[0],3);assert.equal(available(old),1);assert(!old.runs[1]);assert(rescue.message());
  io.data[keys[0]]=latest;
  const w=storage(io,R);w.read();w.write({...p,version:999});const newer=storage(io,R);newer.read();
  assert(!newer.write(blank()));assert(newer.message().includes('只读'));
  const broken=storage({get(){throw Error('no read')},set(){throw Error('no write')}},R);
  assert.deepEqual(broken.read(),blank());assert(!broken.write(p));
  const open=createReward(null);assert.equal(await open.play(),true);
  let handlers={},calls=0,loads=0,disposed=false;
  const fakeAd={onClose(fn){handlers.close=fn},onError(fn){handlers.error=fn},offClose(){delete handlers.close},offError(){delete handlers.error},
    show(){calls++;return calls===1?Promise.reject(Error('not loaded')):Promise.resolve()},load(){loads++;return Promise.resolve()},destroy(){disposed=true}};
  const reward=createReward({createRewardedVideoAd:()=>fakeAd},{rewardedVideoId:'test-id'});
  let tmp=reward.play();await sleepMicro();assert.equal(loads,1);assert.equal(calls,2);handlers.close({isEnded:false});
  assert.equal(await tmp,false);tmp=reward.play();handlers.close({isEnded:true});assert.equal(await tmp,true);
  tmp=reward.play();handlers.close(undefined);assert.equal(await tmp,false);
  tmp=reward.play();handlers.error(Error('no network'));await assert.rejects(tmp);
  tmp=reward.play();reward.destroy();assert.equal(await tmp,false);assert(disposed);assert(!handlers.close);
  const audible=[];let playing=0;
  const audio=createAudio(()=>({play(){playing++;audible.push(this.src);this.paused=false},pause(){this.paused=true},seek(){},stop(){},destroy(){}}),n=>n);
  audio.configure({sound:false,music:false},true);audio.play('dish');assert(!playing);
  audio.configure({sound:true,music:false},true);audio.play('tap');assert.equal(playing,1);
  audio.configure({sound:true,music:true},true);audio.hide();audio.show();assert.equal(playing,3);audio.destroy();
  const images=await artwork();
  const legacy=memory(),legacyDB=storage(legacy,R),v1=blank();
  v1.version=1;v1.stars.fill(3,0,7);v1.current=7;v1.seen=['lid','pair'];v1.prefs.music=true;
  v1.runs[0]={moves:[0],undone:false,usedHint:true};
  v1.runs[2]={moves:[0,-3,1,-4],undone:true,usedHint:false};
  v1.runs[7]={moves:[0,1,2],undone:true,usedHint:true};
  assert(legacyDB.write(v1));
  const migrated=storage(legacy,R),m=migrated.read();
  assert.equal(m.current,7);assert.equal(available(m),7);assert.deepEqual(m.stars,v1.stars);
  assert.equal(m.stars.reduce((a,b)=>a+b),21);assert.deepEqual(m.prefs,v1.prefs);assert.deepEqual(m.seen,v1.seen);
  assert.deepEqual(m.runs[0].moves,[0]);assert(m.runs[0].usedHint);
  assert.deepEqual(m.runs[2].moves,[-3,-4]);assert(!m.runs[2].undone);
  assert(!m.runs[7]);assert(migrated.message().includes('保留'));
  const restored=env(images,{io:legacy});
  restored.tap('start');assert.deepEqual(restored.session.snapshot().stage,R.fresh(7));
  restored.tap('orders');restored.tap('closeOrders');restored.tap(R.greedy(R.fresh(7)));
  const resumeGame=env(images,{io:legacy});resumeGame.tap('start');
  assert.deepEqual(resumeGame.session.snapshot().stage,restored.session.snapshot().stage);
  assert.deepEqual(resumeGame.session.snapshot().progress.stars,v1.stars);
  assert(!resumeGame.session.snapshot().progress.runs[7].usedHint);
  restored.session.destroy();resumeGame.session.destroy();
  const stale=storage(legacy,R),outdated=stale.read();outdated.runs[7].board^=31;
  assert(stale.write(outdated));assert(!storage(legacy,R).read().runs[7]);
  let e=env(images,{noCache:true});
  e.start();e.tap('hint');assert.notEqual(e.session.snapshot().highlight,-1);
  const bad=R.visible(e.session.snapshot().stage).filter(o=>o.type>1).map(o=>o.id);
  for(const id of bad.slice(0,5))e.tap(id);
  assert.equal(e.session.snapshot().modal,'lost');assert.equal(e.session.snapshot().stage.cause,'full');
  e.tap('undo');assert.equal(e.session.snapshot().stage.saucers.filter(v=>v!==null).length,4);e.tap('retry');e.tap('restart');
  e.tap('unlock:3');await sleepMicro();
  assert.deepEqual(e.session.snapshot().stage.open,[true,true,false,true]);
  e.tap(0);e.tap('unlock:2');await sleepMicro();e.tap('undo');
  assert.deepEqual(e.session.snapshot().stage.open,[true,true,true,true]);
  assert.deepEqual(e.session.snapshot().stage.fill,[0,0,0,0]);e.session.destroy();
  e=env(images,{reward:{label:'视频解锁',play:async()=>false}});e.start();e.tap('unlock:2');await sleepMicro();
  assert.equal(e.session.snapshot().stage.open[2],false);e.session.destroy();
  e=env(images,{reward:{label:'视频解锁',play:async()=>{throw Error('offline')}}});e.start();e.tap('unlock:3');await sleepMicro();
  assert.equal(e.session.snapshot().stage.open[3],false);assert.equal(e.session.snapshot().modal,'');e.session.destroy();
  for(const [idx,reason] of [[3,'lid'],[10,'ice'],[14,'wheel']]){
    e=env(images,{level:idx});e.start();const state=e.session.snapshot().stage;
    const object=R.visible(state).find(o=>R.blocked(state,o.id)===reason);
    assert(object,reason);e.tap(object.id);assert.deepEqual(e.session.snapshot().stage,state);assert(e.session.snapshot().note);e.session.destroy();
  }
  // Reproduce an actual poor choice at the new eighth board and recover,
  // including the losing UI, the empty last saucer, and the suggested rewind.
  e=env(images,{level:7});e.start();
  while(e.session.snapshot().stage.status==='playing')e.tap(R.greedy(e.session.snapshot().stage));
  assert.equal(e.session.snapshot().modal,'lost');
  assert.equal(e.session.snapshot().stage.cause,'full');
  e.tap('undo');e.tap('hint');
  const advice=e.session.snapshot().note.match(/撤回 (\d+) 步/);
  assert(advice,'no recoverable prefix for stage 8');
  for(let i=0;i<Number(advice[1]);i++)e.tap('undo');
  e.tap('hint');assert.notEqual(e.session.snapshot().highlight,-1);
  const continuation=R.solve(e.session.snapshot().stage,1100).plan;
  assert.equal(continuation[0],e.session.snapshot().highlight);
  for(const id of continuation)e.tap(id);
  assert.equal(e.session.snapshot().modal,'won');assert.equal(e.session.snapshot().stars,1);e.session.destroy();
  let rollbackSteps=0;
  for(const L of R.levels.slice(22)){
    let s=R.fresh(L.num),seq=[];
    for(let n=0;n<75&&s.status==='playing';n++){
      const opts=R.priorities(s);
      if(!opts.length){
        const back=R.rollbackDistance(s,seq);
        if(back){
          let copy=seq;for(let j=0;j<back;j++)copy=R.undo(copy);
          assert(R.solve(R.replay(L.num,copy).s).plan);
          rollbackSteps=back;
        }
        break;
      }
      const id=opts[0];seq.push(id);s=R.pick(s,id).n;
    }
  }
  assert(rollbackSteps>0);
  // Exit and return to a finished run. Replaying with help must not erase stars.
  e=env(images,{level:3});e.tap('map');e.tap('level:0');e.tap('hint');
  let a=e.session.snapshot().stage;
  while(a.status==='playing'){e.tap(R.greedy(a));a=e.session.snapshot().stage}
  assert.equal(e.session.snapshot().stars,2);assert.equal(e.session.snapshot().progress.stars[0],3);
  e.session.destroy();
  return {backup:true,migration:{level:8,stars:21,preservedSeats:true,compatibleLessonMoves:true,resumed:true},newerVersionReadOnly:true,unavailableStorage:true,rewardOutcomes:['free','complete','cancel','missingResult','error','destroyed'],
    fullSaucerRecovery:true,stage8Rewind:Number(advice[1])+1,blocked:['lid','ice','wheel'],bestStars:true,rollbackSteps,musicAndEffects:true};
}
module.exports=verify;
if(require.main===module)verify().then(console.log).catch(e=>{console.error(e);process.exitCode=1});
