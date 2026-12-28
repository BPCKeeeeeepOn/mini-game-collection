/* Work in the plane of the counter. Render top-down distances with a constant
   foreshortening, so round rims can be solved as circles even on an oval plate. */
const BBQFlow=(()=>{
  const left=11,right=930,floor=1020,lid=6,ky=.89,lip=911;
  const opening=6,maxVisible=18;
  const radius=[0,0,145,170,191,209],gap=10;
  const sizeNoise=[2,1,-4,-1,3,-2,3,4,-2,-1,0,3,-2,2,-1,0,-3];
  const base=[
    [[145,763],[506,747],[411,358],[240,48],[585,229],[697,711]],
    [[138,857],[866,962],[606,728],[331,525],[170,232],[814,361]],
    [[236,796],[246,125],[183,353],[606,962],[459,726],[787,296]]
  ];
  function rad(L,p){
    const pieces=L.plates[p].length;
    // Leave room for a full five-item platter to pass between large dishes
    // already on the counter. Its radius stays constant throughout the slide.
    const clearance=p>=opening&&pieces===5?18:p>opening?4:0;
    const rim=L.rims?.[p]||0;
    return radius[pieces]+rim-clearance+sizeNoise[(p+5*L.layout)%sizeNoise.length];
  }
  function tilt(L,p){return ((p*73+L.num*67+19)%101-50)/186}
  function source(L,p,sites=[]){
    const i=p-opening;
    const x=[[222,675,299,732,182,608,284,707,256,626,166,647,274,725],
             [657,210,698,264,745,306,662,191,595,204,683,246,700,228],
             [278,726,225,654,257,732,218,649,187,587,221,702,291,725]][L.layout][i%14];
    const r=rad(L,p),desired=[110,90,92,116,106,84,108][i%7]-r;
    let best=-Infinity,px=x,py=desired;
    for(let offset=-160;offset<=160;offset+=8){
      const center=Math.max(x<470?r+16:635,Math.min(x<470?306:925-r,x+offset));
      let y=desired;
      for(const other of sites){
        const dist=other.r+r+gap,dx=Math.abs(center-other.x);
        if(dx<dist)y=Math.min(y,other.y-Math.sqrt(dist*dist-dx*dx));
      }
      const score=y-.17*Math.abs(center-x);
      if(score>best){px=center;py=y;best=score}
    }
    return {p,x:px,y:py,r,a:tilt(L,p)};
  }
  const brief=o=>({p:o.p,x:o.x,y:o.y,r:o.r,a:o.a});
  function settle(input,incoming=-1,record=false,push=0,drift=0,delay=0){
    const items=input.map(b=>({...b,vx:b.p===incoming?push:0,vy:0})),steps=record?[items.map(brief)]:null;
    const start=incoming<0,frames=start?164:88,dt=1/120;
    if(!items.length)return {sites:[],steps:steps||[],pressure:0};
    let pressure=0;
    for(let tick=1;tick<=frames;tick++){
      const ceiling=start?lid:Math.min(lid,-336+tick*7.5);
      const gravity=tick<frames-22?11600:0;
      for(const b of items){
        b.ox=b.x;b.oy=b.y;
        b.vx=b.vx*.935+(tick>delay&&tick<delay+20?drift*dt:0);
        b.vy=Math.min(2260,b.vy*.982+gravity*dt);
        b.x+=b.vx*dt;b.y+=b.vy*dt;
      }
      for(let pass=0;pass<(tick===frames?(drift?180:170):(drift?27:17));pass++){
        let worst=0;
        for(let i=0;i<items.length;i++){
          const a=items[i];
          for(let j=i+1;j<items.length;j++){
            const b=items[j],min=a.r+b.r+gap,dx=b.x-a.x,dy=b.y-a.y,dsq=dx*dx+dy*dy;
            if(dsq>=min*min)continue;
            const d=Math.sqrt(dsq)||.001;
            const overlap=min-d,frac=b.r*b.r/(a.r*a.r+b.r*b.r);
            const sx=(d===.001?1:dx/d)*overlap,sy=dy/d*overlap;
            a.x-=sx*frac;a.y-=sy*frac;
            b.x+=sx*(1-frac);b.y+=sy*(1-frac);
            worst=Math.max(worst,overlap);
          }
        }
        for(const b of items){
          const x=Math.max(left+b.r,Math.min(right-b.r,b.x));
          const y=Math.max(ceiling+b.r,Math.min(floor-b.r,b.y));
          worst=Math.max(worst,Math.abs(x-b.x),Math.abs(y-b.y));b.x=x;b.y=y;
        }
        if(worst<.007)break;
      }
      for(let i=0;i<items.length;i++)for(let j=0;j<i;j++){
        const a=items[i],b=items[j],dx=a.x-b.x,dy=a.y-b.y;
        const distanceSquared=dx*dx+dy*dy;
        if(distanceSquared<(a.r+b.r+gap-pressure)**2){
          pressure=Math.max(pressure,a.r+b.r+gap-Math.sqrt(distanceSquared));
        }
      }
      for(const b of items){
        const vx=(b.x-b.ox)/dt,vy=(b.y-b.oy)/dt;
        b.vx=vx*.79;b.vy=vy>.01?vy*.984:vy*.28;
        b.a+=(b.x-b.ox)/b.r*.26;
        if(tick>frames-22){b.vx*=.48;b.vy*=.46}
      }
      if(record)steps.push(items.map(brief));
    }
    return {sites:items.map(brief),steps,pressure};
  }
  // Reconstruct the exact sizes and starting seats of an older move log.
  // Existing plates keep those sizes when the current gravity takes over.
  const original=L=>L.rims?{...L,rims:null}:L;
  function first(L,previous=false,oldGravity=previous){
    if(oldGravity)L=original(L);
    const anchor=base[L.layout];
    const seats=previous?null:oldGravity?L.spots:L.seats||L.spots;
    const places=seats?seats.map(i=>anchor[i]):anchor;
    const list=places.map(([x,y],p)=>({p,x,y,r:rad(L,p),a:tilt(L,p)}));
    const sites=settle(list).sites;
    return oldGravity?sites:dropLoose(sites);
  }
  function clearPlate(L,sites,removed,next,record){
    const bodies=sites.filter(b=>b.p!==removed);
    const incoming=bodies.length<opening&&next<L.plates.length?next:-1;
    if(incoming!==-1)bodies.push(source(L,incoming,sites));
    let best=settle(bodies,incoming,record);
    // If a wide incoming rim catches on both neighbours, release at a slight
    // angle. Compare whole tracks, keeping the same starting shelf position.
    if(incoming!==-1&&best.pressure>5){
      for(const push of [-390,390,760,-760,1320,-1320]){
        const option=settle(bodies,incoming,record,push);
        if(option.pressure<best.pressure)best=option;
        if(best.pressure<=5)break;
      }
    }
    // Tight wedges occasionally need the supporting dishes to slide sideways
    // together. Pick the gentlest roll that separates the rims for the full trip.
    if(best.pressure>6){
      for(const d of [-9200,9200,-18800,18800,-26000,26000,-13200,13200]){
        const trial=settle(bodies,incoming,record,0,d,Math.abs(d)===13200?18:0);
        if(trial.pressure<best.pressure)best=trial;
        if(best.pressure<=5.5)break;
      }
    }
    return {...best,incoming};
  }
  // The lowest reachable centre along a vertical path from the shelf. Looking
  // only at the final circle can put a dish through the rim of a higher one.
  function support(sites,x,r){
    let y=floor-r;
    for(const a of sites){
      const dx=x-a.x,d=a.r+r+gap;
      if(Math.abs(dx)<d)y=Math.min(y,a.y-Math.sqrt(d*d-dx*dx));
    }
    return y;
  }
  // A neighbour can roll away just as the lateral solver runs out of ticks.
  // Finish the free falls from the bottom up. Each plate stops on a real rim
  // or the floor. A common gravitational acceleration keeps the moving rims
  // in order, including when a stack loses several supports at once.
  function dropLoose(sites,steps=null){
    const order=sites.map((b,i)=>i).sort((i,j)=>sites[j].y-sites[i].y);
    const below=[],rest=sites.slice();
    let travel=0;
    for(const i of order){
      const b=sites[i],y=support(below,b.x,b.r);
      if(y-b.y>.01){
        rest[i]={...b,y};
        travel=Math.max(travel,y-b.y);
      }
      below.push(rest[i]);
    }
    if(!travel)return sites;
    if(steps){
      const frames=Math.ceil(Math.sqrt(2*travel/11600)*120);
      for(let i=1;i<frames;i++){
        const dy=11600*(i/120)**2/2;
        steps.push(sites.map((b,j)=>b.y+dy>=rest[j].y?rest[j]:{...b,y:b.y+dy}));
      }
      steps.push(rest);
    }
    return rest;
  }
  // Project each rim onto the horizontal range of centres that would clip it
  // while the incoming plate moves straight down. The complement contains
  // the entrances on both sides, including very narrow off-centre openings.
  function entrances(sites,r,oldRunway=false){
    let spans=[[left+r,right-r]];
    for(const a of sites){
      // Only saves through 1.6 used the extra rectangular runway. The shelf
      // previews can move back, so they take up no space on the counter.
      const edge=oldRunway?lid+3*r+gap:lid+r;
      const d=a.r+gap+(oldRunway?0:r),dy=Math.max(0,a.y-edge);
      if(dy>=d)continue;
      const half=Math.sqrt(d*d-dy*dy)+(oldRunway?r:0);
      const lo=a.x-half,hi=a.x+half,free=[];
      for(const [x0,x1] of spans){
        if(lo>=x0)free.push([x0,Math.min(lo,x1)]);
        if(hi<=x1)free.push([Math.max(hi,x0),x1]);
      }
      spans=free;
      if(!spans.length)break;
    }
    return spans;
  }
  function savedLanding(sites,origin,deep){
    const r=origin.r;
    let best=null,score=-Infinity;
    function test(x){
      if(x<left+r||x>right-r)return;
      const y=support(sites,x,r);
      if(y<lid+r-1e-6)return;
      const value=y-.52*Math.abs(x-origin.x);
      if(value>score){best={...origin,x,y:Math.max(lid+r,y),a:origin.a+(x-origin.x)*.26/r};score=value}
    }
    if(!deep){
      // Retain previous release positions for saved full-width cascades.
      test(origin.x);
      for(let x=left+r;x<=right-r;x+=5)test(x);
      test(right-r);
      if(best)return best;
    }
    for(const [lo,hi] of entrances(sites,r,deep)){
      test(Math.min(hi,Math.max(lo,origin.x)));
      test(lo);test(hi);test((hi+lo)*.5);
      for(let x=lo+5;x<hi;x+=5)test(x);
    }
    return best;
  }
  // A plate can rest against a wall, on the counter bottom, or between two
  // other rims. Between contacts each support arc is convex, so its deepest
  // point lies at an endpoint. Test the exact contact points, including slits
  // much narrower than a sampling grid. Keep the whole descent unobstructed.
  function landing(sites,origin){
    const r=origin.r,spans=entrances(sites,r);
    if(!spans.length)return null;
    const bottom=floor-r,points=[origin.x];
    for(let i=0;i<sites.length;i++){
      const a=sites[i],ra=a.r+r+gap;
      points.push(a.x-ra,a.x+ra);
      if(a.y>=bottom&&a.y-bottom<ra){
        const half=Math.sqrt(ra*ra-(a.y-bottom)**2);
        points.push(a.x-half,a.x+half);
      }
      for(let j=0;j<i;j++){
        const b=sites[j],rb=b.r+r+gap,dx=b.x-a.x,dy=b.y-a.y;
        const dist=Math.sqrt(dx*dx+dy*dy);
        if(dist>ra+rb||dist<=Math.abs(ra-rb))continue;
        const along=(ra*ra-rb*rb+dist*dist)/(2*dist);
        const height=Math.sqrt(Math.max(0,ra*ra-along*along));
        // Only the upper intersection is reachable from the shelf.
        points.push(a.x+(dx*along+Math.sign(dx)*dy*height)/dist);
      }
    }
    let best=null,score=-Infinity;
    for(const [lo,hi] of spans){
      let px,py=-Infinity;
      for(const x of [lo,hi,...points]){
        if(x<lo||x>hi)continue;
        const y=support(sites,x,r);
        if(y<lid+r-1e-6)continue;
        if(y>py+1e-6||(Math.abs(y-py)<=1e-6&&Math.abs(x-origin.x)<Math.abs(px-origin.x))){
          px=x;py=y;
        }
      }
      const value=py-.52*Math.abs(px-origin.x);
      if(value>score){
        best={...origin,x:px,y:Math.max(lid+r,py),a:origin.a+(px-origin.x)*.26/r};
        score=value;
      }
    }
    return best;
  }
  // A spare plate rolls down the exposed shelf into a gap. Its release is
  // staggered so the previous plate reaches its support first. No lifting of
  // the original stack is needed. Interpolated points stay above the rims.
  function addTrack(steps,sites,origin,end){
    // Move sideways above every intervening rim before releasing the plate.
    // Clamping a falling trajectory to support(x) could make it jump upwards
    // at a tangent or cut through a rim between two rendered frames.
    const leftX=Math.min(origin.x,end.x),rightX=Math.max(origin.x,end.x);
    let rail=origin.y;
    for(const a of sites){
      const x=Math.max(leftX,Math.min(rightX,a.x));
      rail=Math.min(rail,support([a],x,end.r));
    }
    const rise=Math.ceil((origin.y-rail)/9),across=Math.ceil((rightX-leftX)/11);
    const fall=end.y-rail,down=Math.max(20,Math.ceil(Math.sqrt(2*fall/11600)*120));
    const frames=rise+across+down;
    for(let f=0;f<=frames;f++){
      const z=across?Math.min(1,Math.max(0,(f-rise)/across)):1,ease=z*z*(3-2*z);
      const t=Math.max(0,(f-rise-across)/down);
      const x=origin.x+(end.x-origin.x)*ease;
      const y=f<rise?origin.y+(rail-origin.y)*f/rise:rail+fall*t*t;
      const body={p:end.p,x,y,r:end.r,a:origin.a+(end.a-origin.a)*ease};
      steps.push(sites.concat(f===0?origin:f===frames?end:body));
    }
  }
  function advance(L,sites,removed,record,next,food,mode='current'){
    if(mode!=='current')L=original(L);
    if(removed===-1){
      const steps=record?[]:null,segments=[];
      const extra=feed(L,sites,next,food,steps,segments,mode);
      return {...extra,steps,segments,pressure:0,incoming:extra.arrivals[0]??-1};
    }
    let base=clearPlate(L,sites,removed,next,record);
    if(mode==='current'&&base.incoming>=0&&base.pressure>6){
      // The moving stack can pinch a large incoming plate. Let the supports
      // settle first and use the same clear entrance as any subsequent plate.
      // Never push a plate through its neighbours to meet a target count.
      const rest=settle(sites.filter(b=>b.p!==removed),-1,record);
      if(rest.pressure<base.pressure&&
        (base.pressure>=gap-1||landing(rest.sites,source(L,next,rest.sites)))){
        base={...rest,incoming:-1};
      }
    }
    const arrivals=[],segments=[];
    let out=mode==='current'?dropLoose(base.sites,base.steps):base.sites;
    if(base.incoming>=0){
      food+=L.plates[next].length;arrivals.push(next++);
    }
    if(record)segments.push({start:0,end:base.steps.length-1,next,sites:out});
    const extra=feed(L,out,next,food,record?base.steps:null,segments,mode);
    out=extra.sites;arrivals.push(...extra.arrivals);
    return {...base,sites:out,arrivals,segments,incoming:arrivals[0]??-1};
  }
  // Test individual openings even if a tall stack blocks the opposite side.
  // A wide strip can accept a whole row as before. Never skip a queued plate.
  function feed(L,sites,next,food,steps=null,segments=[],mode='current'){
    const arrivals=[];
    if(next>=L.plates.length)return {sites,arrivals};
    if(mode!=='current')L=original(L);
    const fullRow=mode!=='current'&&sites.every(b=>b.y-b.r-lid+gap>=2*rad(L,next));
    if(mode==='row'&&!fullRow)return {sites,arrivals};
    let out=sites;
    while(next<L.plates.length&&food+L.plates[next].length<=maxVisible){
      const origin=source(L,next,out);
      const end=mode==='current'?landing(out,origin):savedLanding(out,origin,!fullRow);
      if(!end)break;
      const start=steps?steps.length:0;
      if(steps)addTrack(steps,out,origin,end);
      out=out.concat(end);food+=L.plates[next].length;arrivals.push(next++);
      if(steps)segments.push({start,end:steps.length-1,next,sites:out});
    }
    return {sites:out,arrivals};
  }
  function sample(steps,u){
    if(steps.length<2)return steps[0]||[];
    const t=Math.min(1,Math.max(0,u))*(steps.length-1),i=Math.floor(t),a=steps[i],b=steps[Math.min(steps.length-1,i+1)],f=t-i;
    return a.map((v,k)=>({p:v.p,r:v.r,x:v.x+(b[k].x-v.x)*f,y:v.y+(b[k].y-v.y)*f,a:v.a+(b[k].a-v.a)*f}));
  }
  return {opening,maxVisible,ky,lip,gap,rad,tilt,source,first,advance,sample,settle,left,right,floor,lid,support,dropLoose,landing,entrances,feed};
})();
module.exports=BBQFlow;
