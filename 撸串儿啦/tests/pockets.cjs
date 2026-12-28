'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const F=require('../src/flow'),{R}=require('../src/controller');
const {env,artwork,memory}=require('./fixture.cjs');
const {storage,blank}=require('../src/save');
const sample=require('../web/pocket');
const n=sample.stage-1,L=R.levels[n],full=sample.moves.concat(sample.focus);
function check(s,reverse=false){
  assert.deepEqual(s.fill,[2,2,0,0]);
  assert.deepEqual(s.saucers,[9,null,null,null,null]);
  assert.equal(s.table.length,7);assert.equal(s.next,9);assert.equal(R.waiting(s),3);
  assert.equal(R.visible(s).length,16);
  assert.equal(R.lid(s,5),1);
  const b=s.sites.find(x=>x.p===8);
  assert((reverse?b.x>550:b.x<320)&&b.y>=F.lid+b.r&&b.y<415);
  assert.deepEqual(R.remaining(s,8).map(o=>o.type),[6,2]);
  assert.equal(R.blocked(s,19),'');assert.equal(R.blocked(s,21),'shelf');
  assert.equal(R.pick(s,19).row,1);
  assert(R.solve(s,1100).plan);
}
function track(s){
  const item=R.pick(s,sample.focus);
  // The corn now enters on the first clear. Only the onion is waiting.
  assert.equal(s.next,8);assert(s.table.includes(7));
  assert.deepEqual(item.arrivals,[8]);check(item.n);
  const pass=F.advance(L,s.sites,item.removed,true,s.next,item.food);
  const first=pass.segments[0].sites,second=pass.segments[1].sites;
  assert.deepEqual(first,second.slice(0,6));
  assert(Math.min(...first.map(b=>b.y-b.r))<2*F.rad(L,8));
  const start=F.source(L,8,first),end=second[6];
  assert.deepEqual(pass.steps[pass.segments[1].start][6],start);
  assert.deepEqual(pass.sites,item.n.sites);
  assert(end.y>start.y&&end.x<start.x);
  const reflect=b=>({...b,x:F.left+F.right-b.x});
  const mirrored=F.landing(first.map(reflect),reflect(start));
  assert(mirrored&&mirrored.x>620&&mirrored.y>mirrored.r+F.lid);
  const crowded=[150,470,790].map(x=>({x,y:260,r:137}));
  assert.equal(F.landing(crowded,start),null);
  // Two outside stacks can leave a single narrow entrance in the middle.
  const centre=F.landing(crowded.filter(q=>q.x!==470),start);
  assert(centre&&centre.x>420&&centre.x<520);
  assert.equal(F.feed(L,first,8,17).arrivals.length,0);
  for(const hz of [30,60,120,144]){
    for(let f=0;f<=hz;f++){
      const frame=F.sample(pass.steps,f/hz);
      for(const b of frame){
        assert(b.x-b.r>=F.left-.01&&b.x+b.r<=F.right+.01);
        for(const a of frame)if(a.p!==b.p)assert(Math.hypot(a.x-b.x,a.y-b.y)>a.r+b.r);
      }
    }
    assert.deepEqual(F.sample(pass.steps,1),item.n.sites);
  }
}
module.exports=async function verify(){
  const before=R.replay(n,sample.moves).s;
  assert.equal(R.blocked(before,19),'shelf');track(before);
  check(R.replay(n,[7,8,9,0,1]).s,true);
  const after=R.replay(n,full).s;
  const images=await artwork(),view={width:415,height:834};
  const shot=(e,title)=>e.shoot(path.join(__dirname,'../docs/screens/pocket-'+title+'.png'));
  for(const calm of [false,true]){
    let e=env(images,{view,level:n,calm});e.start();
    for(const id of sample.moves)e.tap(id);
    assert.deepEqual(e.session.snapshot().stage,before);
    if(!calm)shot(e,'start');
    e.tap(9,false);
    if(!calm){e.frame(650);shot(e,'sliding')}
    e.settle();assert.deepEqual(e.session.snapshot().stage,after);
    if(!calm)shot(e,'landed');
    e.tap('undo');assert.deepEqual(e.session.snapshot().stage,before);
    e.tap(9,false);e.frame(calm?10:515);e.session.hide();
    const io=e.io;e.session.destroy();
    e=env(images,{view,io});e.start();
    check(e.session.snapshot().stage);
    e.tap(19);const opened=e.session.snapshot().stage;
    assert.equal(R.made(opened),1);assert.equal(R.lid(opened,5),0);
    assert.deepEqual(opened.recipe[1],[2,2,2]);
    if(!calm)shot(e,'onion');
    e.tap(20);assert.equal(R.count(e.session.snapshot().stage,1),1);
    const tail=R.solve(e.session.snapshot().stage,1100).plan;assert(tail);
    for(const id of tail)e.tap(id);
    assert.equal(e.session.snapshot().modal,'won');e.session.destroy();
  }
  // The exact interrupted 1.4 board should open the pocket on resume.
  const io=memory(),value=blank();value.version=3;value.current=n;value.stars.fill(3,0,n);
  value.seen=['lid','pair'];value.runs[n]={moves:full,board:L.board};
  storage(io,R).write(value);
  let e=env(images,{view,io});e.start();check(e.session.snapshot().stage);
  assert.equal(e.session.snapshot().progress.stars.reduce((a,b)=>a+b),18);
  e.tap(19);e.session.destroy();e=env(images,{view,io});e.start();
  assert.equal(R.made(e.session.snapshot().stage),1);
  e.tap('undo');check(e.session.snapshot().stage);e.tap('undo');
  const len=sample.moves.length;
  assert.deepEqual(e.session.snapshot().stage,R.replay(n,sample.moves,0,len,len,len).s);
  e.session.destroy();
  return {stage:7,plateCount:7,food:16,arrivals:[[6,7],[8]],left:true,centre:true,right:true,undo:true,restored:true,upgraded:true};
};
if(require.main===module)module.exports().then(console.log).catch(err=>{console.error(err);process.exitCode=1});
