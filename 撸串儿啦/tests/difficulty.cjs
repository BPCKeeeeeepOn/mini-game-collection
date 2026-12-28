'use strict';
const assert=require('node:assert/strict');
const {R}=require('../src/controller');
const {bound,inspect,simple,trials,singleSaucerPossible,parkingPossible}=require('../tools/pressure.cjs');

// This is a policy comparison, not a prediction of human win percentages.
// Both policies use a ready saucer, then a random direct match. When blocked
// one taps at random and the other picks a shortest unlocked dish.
function measure(r=R,runs=200){
  return r.levels.map(l=>{
    const s=r.fresh(l.num),solved=r.solve(s,1100),example=inspect(r,s,solved.plan);
    assert(example,'hint cannot finish level '+l.id);
    const certificate=bound(l,example);
    if(l.id<=8&&certificate.total<example.park&&parkingPossible(r,s,example.park-1,4,250000)===false)
      certificate.total=example.park;
    if(certificate.peak<2&&l.id>1&&singleSaucerPossible(r,s)===false)
      certificate.peak=2;
    assert(certificate.total<=example.park&&certificate.peak<=example.peak,'invalid bound on '+l.id);
    return {id:l.id,firstParkAfter:example.first,parkingBound:certificate.total,peakBound:certificate.peak,
      exampleParks:example.park,examplePeak:example.peak,parkingWaves:example.waves,
      greedyWins:simple(r,s),randomWins:trials(r,s,runs),shortestWins:trials(r,s,runs,true),
      solveVisits:solved.visits};
  });
}
function verify(){
  const runs=200,levels=measure(R,runs);
  // Stage 7 now exposes the third onion after clearing the left pocket.
  // Its new three-park route is checked separately in pockets.cjs.
  const minimum=[0,2,3,4,5,5,3,6];
  for(const [n,expected] of minimum.entries())assert(levels[n].parkingBound>=expected,'stage '+(n+1)+' became too easy');
  assert.equal(levels[0].exampleParks,0);
  assert.equal(levels[1].exampleParks,2);assert.equal(levels[7].exampleParks,6);
  assert.equal(levels[7].peakBound,4);assert(!levels[4].greedyWins&&!levels[7].greedyWins);
  assert(levels.slice(1).every(l=>l.peakBound>=2&&l.firstParkAfter<=8));
  assert.equal(levels[6].exampleParks,3);
  assert(levels.slice(4).every(l=>l.id===7?l.examplePeak>=2:l.examplePeak===4));
  assert(levels.slice(7).every(l=>l.shortestWins<runs*.55));
  assert(levels.slice(22).every(l=>l.exampleParks<=R.levels[l.id-1].coal));
  return {runs,levels};
}
module.exports={measure,verify};
if(require.main===module)console.table(verify().levels);
