'use strict';
// A separate, deterministic stress run for physics changes. Mix direct
// matches with early clears and extra skewers, including losing paths.
const assert=require('node:assert/strict');
const F=require('../src/flow'),{R}=require('../src/controller');
const fs=require('node:fs'),path=require('node:path');

// Independent of the interval solver. At an x coordinate, the closest point
// of the whole entry path to a stationary rim lies directly beside that rim
// or at the last point of the path, one radius below the shelf.
function hasRoom(sites,r){
  const edge=F.lid+r;
  const blockers=sites.map(b=>({x:b.x,span:(b.r+r+F.gap)**2-Math.max(0,b.y-edge)**2}));
  next:for(let x=F.left+r;x<=F.right-r;x++){
    for(const b of blockers)if((x-b.x)**2<b.span)continue next;
    return true;
  }
  return false;
}
function run(games=70){
  let seed=97123;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const seen=new Set(),sizes=new Set();
  const stats={games:0,layouts:0,clears:0,cascades:0,resumed:0,capacityLimited:0,
    inspectedFrames:0,smallestGap:Infinity,largestFreeFall:0};
  function stable(l,s,move){
    const food=R.visible(s).length;
    assert(food<=F.maxVisible);
    const key=s.geometry+':'+s.next;
    const label='L'+l.id+' '+key;
    if(s.status==='playing'&&R.waiting(s)&&!sizes.has(key+'|'+food)){
      sizes.add(key+'|'+food);
      const r=F.rad(l,s.next);
      if(hasRoom(s.sites,r)){
        assert(food+l.plates[s.next].length>F.maxVisible,'missed entry '+label);
        stats.capacityLimited++;
      }
    }
    if(seen.has(key))return;
    seen.add(key);stats.layouts++;
    for(const b of s.sites){
      assert(b.y>=F.lid+b.r-.01&&b.y<=F.floor-b.r+.01,label);
      assert(b.x>=F.left+b.r-.01&&b.x<=F.right-b.r+.01,label);
      let down=F.floor-b.r-b.y;
      for(const a of s.sites){
        if(a.p===b.p||a.y<=b.y)continue;
        const d2=(a.r+b.r+F.gap)**2-(a.x-b.x)**2;
        if(d2>0)down=Math.min(down,a.y-b.y-Math.sqrt(d2));
      }
      stats.largestFreeFall=Math.max(down,stats.largestFreeFall);
      assert(down<.02,'unsupported plate '+b.p+' '+label+' gap '+down);
    }
    const frames=move?F.advance(l,move.before.sites,move.removed,true,move.before.next,move.food).steps:[s.sites];
    for(const frame of frames){
      stats.inspectedFrames++;
      for(let i=0;i<frame.length;i++)for(let j=0;j<i;j++){
        const a=frame[i],b=frame[j],gap=Math.hypot(a.x-b.x,a.y-b.y)-a.r-b.r;
        assert(gap>0,'intersecting rims '+label);
        stats.smallestGap=Math.min(gap,stats.smallestGap);
      }
    }
  }
  for(const l of R.levels){
    stable(l,R.fresh(l.num));
    for(let i=0;i<games;i++){
      stats.games++;
      let s=R.fresh(l.num);
      if(i%5===3)s=R.unlock(s,2);
      if(i%5===4)s=R.unlock(s,3);
      while(s.status==='playing'){
        const choices=R.candidates(s).map(id=>{
          const o=l.pieces[id],direct=R.lane(s,o.type)>=0;
          return {id,value:(direct?1.6:0)+random()*2-.32*R.remaining(s,o.p).length};
        });
        choices.sort((a,b)=>b.value-a.value);
        assert(choices.length);
        const move=R.pick(s,choices[0].id);
        assert(move);
        if(move.emptied)stats.clears++;
        if(move.arrivals.length>1)stats.cascades++;
        if(!move.emptied&&move.reveal)stats.resumed++;
        if(move.emptied||move.reveal)stable(l,move.n,{before:s,removed:move.removed,food:move.food});
        else if(R.waiting(move.n)&&R.visible(move.n).length+l.plates[move.n.next].length===F.maxVisible)
          stable(l,move.n);
        s=move.n;
      }
    }
  }
  stats.smallestGap=+stats.smallestGap.toFixed(4);
  stats.largestFreeFall=+stats.largestFreeFall.toFixed(4);
  return stats;
}
if(require.main===module){
  const result=run();
  fs.writeFileSync(path.join(__dirname,'../docs/settling.json'),JSON.stringify(result,null,2)+'\n');
  console.log(result);
}
module.exports=run;
