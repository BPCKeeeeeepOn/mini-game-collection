'use strict';
// Reproducible control policies, not a model of human win rates. Test whether
// gravity resolves and a fixed shot or unattended flight can clear the game.
const assert=require('node:assert/strict');
const J=require('../src/games/jelly.logic'),S=require('../src/games/sea.logic'),A=require('../src/games/sky.logic');
const {rng}=require('../src/core/util');
function run(samples=16){
 const rnd=rng(7719);
 const result={perStage:samples,states:0,peakOverlap:0,maxTicks:0,steps:0,unattended:0,straight:0,forcedFirst:0,stats:[]};
 for(let i=0;i<30;i++){
  const jelly=J.level(i),sea=S.level(i),sky=A.level(i);
  const stats={stage:i+1,fruitRandom:0,fruitAimed:0,pearlRandom:0,pearlAimed:0,flight:0};
  const first=J.initial(jelly);let straight=S.initial(sea);const drift=A.initial();drift.started=true;
  while(!first.done){J.begin(first,jelly,216);while(first.busy)J.tick(first,jelly)}
  if(first.done==='win')result.forcedFirst++;
  while(!straight.done)straight=S.simulate(straight,sea,0);
  if(straight.done==='win')result.straight++;
  while(!drift.done)A.tick(drift,sky,false);
  if(drift.done==='win')result.unattended++;
  for(let turn=0;turn<samples;turn++){
   const aimed=turn%2===1;
   const j=J.initial(jelly);
   while(!j.done){
     let x=56+320*rnd();
     if(aimed){
       const sorted=j.balls.slice().sort((a,b)=>a.y-b.y);
       const q=sorted.find(b=>b.k===j.choice||j.choice===11||b.ice);
       if(q)x=q.x+(rnd()-.5)*10;
     }
     assert(J.begin(j,jelly,x));let frame=0;
     while(j.busy){J.tick(j,jelly);assert(++frame<650)}
     result.maxTicks=Math.max(result.maxTicks,frame);result.steps+=frame;result.states++;
     for(const [k,b] of j.balls.entries()){
      assert(b.y+J.R[b.k]<=J.floor+.01&&b.x+J.R[b.k]<=J.right+.01&&b.x-J.R[b.k]>=J.left-.01);
      for(let n=0;n<k;n++){
       const a=j.balls[n],pen=J.R[a.k]+J.R[b.k]-Math.hypot(a.x-b.x,a.y-b.y);
       result.peakOverlap=Math.max(result.peakOverlap,pen);
       assert(pen<.09,'jammed fruit '+i+' pen '+pen);
      }
     }
   }
   if(j.done==='win')stats[aimed?'fruitAimed':'fruitRandom']++;
   let s=S.initial(sea);
   while(!s.done){
     let angle=rnd()*2.2-1.1;
     if(aimed){
      const bottom=s.mobs.filter(m=>m.row===Math.max(...s.mobs.map(t=>t.row)));
      const k=bottom[Math.floor(rnd()*bottom.length)];
      angle=S.aim(k.x+(rnd()-.5)*12,k.y,s.from)
     }
     s=S.simulate(s,sea,angle);assert(s.round<=sea.budget);assert(s.mobs.every(m=>m.hp>0))
   }
   if(s.done==='win')stats[aimed?'pearlAimed':'pearlRandom']++;
   const f=A.initial();f.started=true;let press=true;
   for(let tick=0;tick<8000&&!f.done;tick++){
    if(tick%32===0){
     const q=sky.gate(f.next),y=A.center(q,f.time);
     press=f.y+f.vy*.03>y+(rnd()-.5)*63;
    }
    A.tick(f,sky,press);
    assert(f.hearts>=0&&f.hearts<=3&&f.y>=A.ceiling&&f.y<=A.floor)
   }
   if(f.done==='win')stats.flight++;
  }
  result.stats.push(stats);
 }
 result.avgSettleSeconds=+(result.steps/result.states/J.rate/1.88).toFixed(3);
 result.peakOverlap=+result.peakOverlap.toFixed(4);
 assert.equal(result.unattended,0);assert.equal(result.straight,0);
 assert(result.forcedFirst<3);return result
}
module.exports=run;
if(require.main===module){const {stats,...r}=run();console.log(r)}
