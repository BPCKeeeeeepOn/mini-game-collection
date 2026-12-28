const assert=require('node:assert/strict');
const {R}=require('../src/controller'),F=require('../src/flow');
module.exports=function verify(){
  assert.equal(R.levels.length,30);
  const out={starts:0,complete:0,taps:0,physicsSnapshots:0,minimumGap:Infinity,undoChecks:0,midgameUnlocks:0,maxOnTable:0,maxPlates:0,multiRefills:0,sharedTickets:0,events:{ice:0,spin:0,lid:0,coal:0},traces:[],routes:[]};
  function check(s){
    const L=R.levels[s.level];
    const onTable=R.visible(s);
    assert(onTable.length<=F.maxVisible);
    assert.equal(F.dropLoose(s.sites),s.sites,'a plate is hanging above its support on stage '+L.id);
    if(R.waiting(s)&&onTable.length+L.plates[s.next].length<=F.maxVisible){
      assert.deepEqual(F.entrances(s.sites,F.rad(L,s.next)),[],'a reachable opening was left empty on stage '+L.id);
    }
    out.maxOnTable=Math.max(out.maxOnTable,onTable.length);
    out.maxPlates=Math.max(out.maxPlates,s.table.length);
    assert.equal(s.removed.length+s.table.length,s.next);
    assert(s.table.length>=Math.min(F.opening,L.plates.length-s.removed.length));
    assert.deepEqual(s.sites.map(v=>v.p),s.table);
    assert.equal(new Set(s.removed.concat(s.table)).size,s.next);
    assert.equal(s.where.filter(k=>k===2).length,s.fill.reduce((a,b)=>a+b,0));
    const parked=s.saucers.filter(k=>k!==null);assert.equal(new Set(parked).size,parked.length);
    if(s.status==='playing')assert.deepEqual(R.ready(s),[],'a matching saucer is still waiting');
    assert.equal(s.where.filter(k=>k===1).length,parked.length);
    for(const id of parked)assert.equal(s.where[id],1);
    for(const p of s.removed)assert(!R.remaining(s,p).length);
    for(let p=s.next;p<L.plates.length;p++)assert.equal(L.plates[p].length,R.remaining(s,p).length);
    const q=s.reserve.flat().concat(s.recipe.filter(Boolean),s.finished.flat());
    const active=s.recipe.filter(Boolean).length;
    assert.equal(active,Math.min(s.open.filter(Boolean).length,L.total-R.made(s)));
    s.recipe.forEach((ticket,r)=>{if(ticket)assert(s.open[r])});
    assert.deepEqual(q.map(t=>t.join('')).sort(),L.lanes.flat().map(t=>t.join('')).sort());
    const used=s.finished.flat(2).concat(s.recipe.flatMap((q,r)=>q?q.slice(0,R.count(s,r)):[]));
    assert.deepEqual(used.sort(),L.pieces.filter(o=>s.where[o.id]===2).map(o=>o.type).sort());
    if(s.status==='won'){assert.equal(s.table.length,0);assert.equal(R.waiting(s),0);assert.equal(parked.length,0)}
  }
  function physical(sites,stable=false){
    out.physicsSnapshots++;
    for(const [i,b] of sites.entries()){
      assert(b.x>=F.left+b.r-1e-3&&b.x<=F.right-b.r+1e-3);
      assert(b.y<=F.floor-b.r+.01);if(stable)assert(b.y>=F.lid+b.r-.01);
      for(const t of sites.slice(i+1)){
        const gap=Math.hypot(t.x-b.x,t.y-b.y)-t.r-b.r;
        out.minimumGap=Math.min(out.minimumGap,gap);
        assert(gap>0,'overlapping dishes, gap '+gap);
      }
    }
  }
  function play(L,seq){
    out.starts++;
    let s=R.replay(L.num,seq).s,layout=F.first(L);physical(layout,true);
    const ids=seq.slice(),solved=R.solve(s);
    assert(solved.plan,'unreachable '+L.id+' '+seq.join(','));
    let peak=0,maxFood=R.visible(s).length;
    for(const id of solved.plan){
      const snapshot=JSON.stringify(s);
      if(!seq.length)for(const row of [2,3]){
        const withSeat=R.unlock(s,row);
        if(!withSeat?.recipe[row])continue;
        assert(R.solve(withSeat,1100).plan,'midgame unlock loses stage '+L.id+' on move '+ids.length);
        out.midgameUnlocks++;
      }
      const m=R.pick(s,id);assert(m);
      if(m.from<0){
        const siblings=R.remaining(s,L.pieces[id].p).filter(v=>v.type===m.type&&v.id!==id);
        if(siblings.length){
          assert(!m.emptied&&m.n.table.includes(L.pieces[id].p),'one tap cleared duplicate pieces');
          assert(siblings.every(v=>m.n.where[v.id]===0));
        }
      }
      assert.equal(JSON.stringify(s),snapshot);
      assert.equal(m.steps[0].id,id);assert.equal(m.steps[0].from,-1);
      let prev=s;
      for(const [j,step] of m.steps.entries()){
        const {n,row}=step;
        assert.deepEqual(prev.where.map((v,i)=>v===n.where[i]?null:i).filter(x=>x!==null),[step.id]);
        if(j){
          assert.equal(step.id,R.ready(prev)[0]);
          assert.equal(prev.saucers[step.from],step.id);assert.equal(n.saucers[step.from],null);
          assert.equal(n.parked,prev.parked);assert.equal(n.table,prev.table);
          assert.equal(step.emptied,false);assert(row>=0);
          out.autoTransfers++;
        }
        if(row>=0){assert.equal(R.target(prev,row),step.type);assert.equal(n.fill[row],prev.fill[row]+1)}
        if(step.complete){
          assert.deepEqual(R.nextTicket(prev,row),n.recipe[row]);
          if(!prev.reserve[row%2].length&&n.recipe[row])out.sharedTickets++;
          assert.equal(R.count(n,row),0);
          for(let other=0;other<4;other++)if(other!==row){
            assert.equal(n.fill[other],prev.fill[other]);assert.deepEqual(n.recipe[other],prev.recipe[other]);
          }
        }
        out.events.lid+=step.lifted.length;prev=n;
      }
      assert.equal(prev,m.n);
      out.longestChain=Math.max(out.longestChain,m.steps.length-1);
      if(m.thaw)out.events.ice++;
      if(m.spin)out.events.spin++;
      if(L.coal&&m.row<0)out.events.coal++;
      if(m.emptied||m.reveal){
        const slide=F.advance(L,layout,m.removed,true,s.next,R.visible(s).length-1);
        assert.deepEqual(slide.sites,m.n.sites);
        assert.deepEqual(slide.arrivals,m.arrivals);
        assert.deepEqual(m.arrivals,Array.from({length:m.n.next-s.next},(_,i)=>s.next+i));
        if(m.arrivals.length>1)out.multiRefills++;
        assert.equal(slide.incoming,m.incoming);
        assert.deepEqual(slide.sites.map(v=>v.p),m.n.table);
        for(const p of m.arrivals){
          const pos=slide.sites.find(v=>v.p===p);
          const segment=slide.segments.findIndex(part=>part.next===p+1);
          const start=F.source(L,p,segment?slide.segments[segment-1].sites:layout);
          assert(pos.y>start.y);
          assert.deepEqual(slide.steps[slide.segments[segment].start].find(v=>v.p===p),start);
        }
        for(const v of slide.steps)physical(v);
        for(const hz of [30,60,120,144]){
          assert.deepEqual(F.sample(slide.steps,1),slide.sites);
          for(let t=0;t<hz;t+=2)physical(F.sample(slide.steps,t/hz));
        }
        layout=slide.sites;physical(layout,true);
      }
      ids.push(id);out.taps++;check(m.n);
      if(ids.length%4===2||m.emptied||m.reveal){
        assert.deepEqual(R.replay(L.num,R.undo(ids)).s,s);out.undoChecks++;
      }
      s=m.n;peak=Math.max(peak,s.saucers.filter(k=>k!==null).length);
      maxFood=Math.max(maxFood,R.visible(s).length);
    }
    assert.equal(s.status,'won');assert.equal(R.made(s),L.total);assert.deepEqual(R.replay(L.num,ids).s,s);
    assert.equal(solved.plan.length,L.pieces.length);
    assert.equal(new Set(solved.plan).size,L.pieces.length);
    assert.equal(R.pick(s,0),null);out.complete++;
    if(!seq.length)out.traces.push({id:L.id,name:L.label,skewers:L.total,plates:L.plates.length,
      first:R.visible(R.fresh(L.num)).length,maximum:maxFood,features:L.features,parked:s.parked,peak,actions:ids});
    out.routes.push({stage:L.id,extra:seq.map(n=>-n),taps:solved.plan.length,parked:s.parked});
  }
  out.autoTransfers=0;out.longestChain=0;
  const wraps=R.levels.map(l=>JSON.stringify(l.plates.map(d=>d.map(o=>o.type))));
  assert.equal(new Set(wraps).size,30);
  for(const L of R.levels){
    assert(L.peak<=18);assert.equal(L.total*3,L.pieces.length);
    assert(L.plates.every(a=>a.length>=2&&a.length<=5));
    assert.equal(new Set(L.pieces.map(o=>o.id)).size,L.pieces.length);
    const openPlates=L.plates.slice(0,F.opening).filter((d,p)=>!L.covers[p]);
    assert(openPlates.some(d=>d.every(o=>o.type===d[0].type)),'missing single-food plate '+L.id);
    assert(openPlates.some(d=>{
      const types=new Set(d.map(o=>o.type));
      return types.size>1&&types.size<d.length;
    }),'missing mixed plate with repeats '+L.id);
    for(const p of L.wheels)assert(L.ice[p]===undefined&&L.covers[p]===undefined);
    const start=R.fresh(L.num);
    check(start);
    assert.equal(start.table.length,F.opening);
    assert.deepEqual(start.open,[true,true,false,false]);
    for(const o of L.pieces){
      if(o.p>=6)assert.equal(R.pick(start,o.id),null);
      if(R.blocked(start,o.id))assert.equal(R.pick(start,o.id),null);
    }
    if(L.teach&&L.teach!=='tap')assert(L.features.includes(L.teach));
    for(const seq of [[],[-3],[-4],[-3,-4],[-4,-3]])play(L,seq);
  }
  assert(Object.values(out.events).every(v=>v>0));
  out.minimumGap=Number(out.minimumGap.toFixed(3));
  assert.equal(out.complete,150);
  assert.equal(out.autoTransfers,out.routes.reduce((k,x)=>k+x.parked,0));
  assert(out.sharedTickets>0);
  assert(out.multiRefills>0&&out.maxPlates>F.opening);
  return out;
};
if(require.main===module){const v=module.exports();console.log(v.complete,v.taps,v.minimumGap,v.events,v.physicsSnapshots)}
