'use strict';
const F=require('../src/flow');
// The two queues use disjoint foods. Until one queue can be completed, each
// rod must follow a prefix of its own queue. Later the free rod can share.
function supply(l,queue,next){
  let made=0;
  for(;;){
    const left=Array(9).fill(0),cap=left.slice();
    for(let p=0;p<next;p++)if(!(l.covers[p]>made))
      for(const item of l.plates[p])left[item.type]++;
    let count=0,shared=false;
    for(const lane of queue){
      let n=0;
      for(const type of lane){if(!left[type])break;left[type]--;cap[type]++;n++}
      count+=Math.floor(n/3);
      if(n===lane.length)shared=true;
    }
    if(shared){
      // A spare rod can start a later ticket before the current one ends.
      // Relax order once sharing is possible to keep a valid lower bound.
      for(let t=0;t<cap.length;t++)cap[t]+=left[t];
      count=Math.floor(cap.reduce((a,b)=>a+b,0)/3);
    }
    if(count===made)return {made,cap};
    made=count;
  }
}
// Follow physical removal histories. Several refills can follow one removal
// and a wide table may lose a plate without a refill. For each type at least
// cleared minus maximum consumed must have been parked. Never assume the
// earlier fixed relation between the number of removed and revealed plates.
function bound(l,example){
  const queue=l.lanes.map(q=>q.flat());
  if(queue[0].some(t=>queue[1].includes(t)))throw Error('Separate lanes required');
  const caps=l.plates.map((_,n)=>supply(l,queue,n));
  // Verify the exact figures on early boards when possible. On long boards
  // stop once the lower bound is demonstrated. A budget cutoff credits the
  // player with a free finish, so it can only weaken the reported bound.
  let total=Math.min(example.park,l.id<=10?Infinity:4);
  let peak=Math.min(example.peak,l.id<=10?Infinity:2);
  let budget=l.id<=10?3000:450;
  function walk(sites,next,counts,forced,at){
    if(next>=l.plates.length)return;
    const {made,cap}=caps[next];
    for(const {p} of sites){
      if(l.covers[p]>made)continue;
      const picked=counts.slice();
      for(const o of l.plates[p])picked[o.type]++;
      let occupied=0,cumulative=0;
      const required=picked.map((n,t)=>{
        const now=Math.max(0,n-cap[t]),ever=Math.max(forced[t],now);
        occupied+=now;cumulative+=ever;return ever;
      });
      if(occupied>5)continue;
      const high=Math.max(at,occupied);
      if(cumulative>=total&&high>=peak)continue;
      const finish=()=>{total=Math.min(total,cumulative);peak=Math.min(peak,high)};
      if(--budget<0||(sites.length===F.opening&&next+1===l.plates.length)){finish();continue}
      const deal=F.advance(l,sites,p,false,next,0);
      // Each extra dish only appends to the stack. Visit every possible
      // prefix, including a cascade resumed on a non-clearing tap before
      // the next removal. All of those prefixes have the same supports.
      let maxRemaining=sites.reduce((n,o)=>n+(o.p===p?0:l.plates[o.p].length),0);
      for(let n=0;n<=deal.arrivals.length;n++){
        if(n<deal.arrivals.length){
          maxRemaining+=l.plates[next+n].length;
          if(maxRemaining<=F.maxVisible||(!n&&sites.length===F.opening))continue;
        }
        if(next+n>=l.plates.length)finish();
        else walk(deal.sites.slice(0,sites.length-1+n),next+n,picked,required,high);
      }
    }
  }
  walk(F.first(l),F.opening,Array(9).fill(0),Array(9).fill(0),0);
  return {peak,total};
}
// The supply estimate ignores ice, wheels and which occupied saucer auto-fills
// first. Resolve a small remaining uncertainty by trying every legal tap.
// A cutoff returns "unknown", never a claim that a route is impossible.
function parkingPossible(r,s,total,peak,limit){
  const seen=new Set(),l=r.levels[s.level];
  function step(state){
    if(state.status==='won')return true;
    if(state.status!=='playing')return false;
    if(seen.size>=limit)return null;
    const key=state.where.join('')+'/'+state.saucers.join('.')+'/'+state.fill.join('.')+'/'+state.parked+'/'+
      state.recipe.map(q=>q?q.join(''):'-').join('.')+'/'+state.reserve.map(q=>q.join('.')).join('/')+'/'+
      (r.waiting(state)?state.geometry:'');
    if(seen.has(key))return false;
    seen.add(key);
    const full=state.parked>=total||state.saucers.filter(id=>id!==null).length>=peak;
    for(const id of r.candidates(state)){
      if(full&&r.lane(state,l.pieces[id].type)<0)continue;
      const trial=step(r.pick(state,id,true).n);
      if(trial!==false)return trial;
    }
    return false;
  }
  return step(s);
}
const singleSaucerPossible=(r,s)=>parkingPossible(r,s,Infinity,1,12000);
function inspect(r,s,plan){
  if(!plan)return null;
  let peak=0,first=null,waves=0,off=false,pre=0,steps=0,choices=[];
  for(const id of plan){
    const m=r.pick(s,id);
    if(!m)return null;
    const store=m.row<0;
    if(store){
      if(first===null)first=steps;
      if(!r.made(s))pre++;
      if(!off){
        waves++;
        const options=s.table.filter(p=>!r.lid(s,p)&&r.remaining(s,p).length<=4-s.saucers.filter(x=>x!==null).length);
        choices.push(options.length);
      }
    }
    off=store;
    steps++;
    s=m.n;peak=Math.max(peak,s.saucers.filter(x=>x!==null).length);
  }
  return s.status==='won'?{park:s.parked,peak,first,pre,waves,choices}:null;
}
function simple(r,start,random=null,short=false){
  let s=start;
  while(s.status==='playing'){
    let id;
    if(!random)id=r.greedy(s);
    else{
      const ready=r.ready(s);
      if(ready.length)id=ready[0];
      else{
        const options=r.visible(s).filter(o=>!r.blocked(s,o.id));
        const direct=options.filter(o=>r.lane(s,o.type)>=0);
        let pool=direct.length?direct:options;
        if(short&&!direct.length){
          const min=Math.min(...pool.map(o=>r.remaining(s,o.p).length));
          pool=pool.filter(o=>r.remaining(s,o.p).length===min);
        }
        id=pool[Math.floor(random()*pool.length)]?.id;
      }
    }
    if(id==null)return false;
    const move=r.pick(s,id,true);if(!move)return false;
    s=move.n;
  }
  return s.status==='won';
}
function trials(r,s,n=100,short=false){
  let wins=0,seed=72723;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<n;i++)if(simple(r,s,rand,short))wins++;
  return wins;
}
module.exports={bound,inspect,simple,trials,singleSaucerPossible,parkingPossible};
