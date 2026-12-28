'use strict';
const Flow = require('./flow');
const {stamp}=require('./save');
const names=['牛肉','玉米','青椒','烤肠','香菇','鲜虾','洋葱','鸡翅','鱿鱼圈'];
const chapters=['街角开摊','双味小巷','冰火长街','灯影转盘','夜市压轴'];
const kinds=['lid','pair','ice','wheel','trio','coal'];
const book={
  lid:['揭盖','穿好一串，盖上的数字就减 1。','归零后，盘里的食材才可以取。'],
  pair:['双味串','签头的大图提示下一块食材。','按签上的小图，从上往下穿。'],
  ice:['冰封','蓝冰里的食材要最后拿。','取完同盘其他食材，它就会解冻。'],
  wheel:['旋转盘','转盘上只能取金圈里的食材。','取走一块，下一块就会转到金圈。'],
  trio:['三色串','这次一串要穿三种不同的食材。','看清签上顺序，留好下一块。'],
  coal:['省炭','每次放进小碟会消耗一块炭。','用完炭仍能直接穿签，再暂存就会失败。']
};
function decode(def,num){
  if(!Array.isArray(def.dishes)||def.dishes.some(d=>typeof d!=='string'||!/^[0-8]{2,5}$/.test(d)))
    throw Error('invalid plate on level '+(num+1));
  let id=0;const pieces=[],bag=Array(9).fill(0);
  const plates=def.dishes.map((d,p)=>Array.from(d,(v,j)=>{
    // Identity belongs to a position, even when two pieces share their type.
    const o={p,j,id:id++,size:d.length,type:Number(v),repeated:d.indexOf(v)!==d.lastIndexOf(v)};
    pieces.push(o);bag[o.type]++;return o;
  }));
  const lanes=def.rods.map(list=>list.map(k=>Array.from(k,Number)));
  if(lanes.length!==2||lanes.some(a=>!a.length))throw Error('empty rod queue');
  let total=0;
  for(const list of lanes)for(const ticket of list){
    if(ticket.length!==3)throw Error('recipe must contain three pieces');
    total++;for(const t of ticket)bag[t]--;
  }
  const sizes=plates.map(p=>p.length).sort((a,b)=>b-a);
  const peak=sizes.slice(0,Flow.opening).reduce((a,b)=>a+b,0);
  if(plates.length<Flow.opening||peak>Flow.maxVisible||
    bag.some(x=>x!==0))throw Error('invalid level '+(num+1));
  for(const order of [def.spots,def.seats])
    if(order&&[...order].sort().join(',')!=='0,1,2,3,4,5')throw Error('invalid initial positions');
  for(const p of Object.keys(def.rims||{})){
    const extra=def.rims[p];
    if(plates[p]?.length!==2||!Number.isInteger(extra)||extra<0||extra>26)throw Error('invalid plate rim');
  }
  const covers=def.covers||{},ice=def.ice||{},wheels=def.wheels||[];
  const features=kinds.filter(t=>({
    lid:Object.keys(covers).length,pair:lanes.some(a=>a.some(b=>new Set(b).size===2)),
    trio:lanes.some(a=>a.some(b=>new Set(b).size===3)),ice:Object.keys(ice).length,
    wheel:wheels.length,coal:def.coal
  })[t]);
  const board=stamp(JSON.stringify([def.dishes,def.rods,covers,ice,wheels,def.coal||0]));
  return {num,id:num+1,board,previous:def.previous,chapter:Math.floor(num/6),label:def.label,layout:def.layout,teach:def.teach||'',
    features,peak,plates,pieces,lanes,total,covers,ice,wheels,spots:def.spots,seats:def.seats,rims:def.rims,coal:def.coal||0};
}
function createRules(defs){
  const levels=defs.map(decode);
  const initial=[],placements=new Map();
  function slide(s,removed,food,mode){
    // Placement depends on removal order as well as which plates have been
    // dealt. The resolver and replay share immutable endpoints, never frames.
    const L=levels[s.level];
    const key=s.geometry+'/'+removed+(mode==='current'?'':'#'+mode);
    let result=placements.get(key);
    if(!result){
      // The first six landing positions and each spare position only depend
      // on the path, so different picks can reuse the same physical solve.
      result=Flow.advance(L,s.sites,removed,false,s.next,0,mode);
      if(placements.size>=1024)placements.delete(placements.keys().next().value);
      placements.set(key,result);
    }
    // Optional plates are appended without disturbing the existing stack.
    // A full table can pause this same cascade and resume on a later pick.
    let take=0;
    for(const p of result.arrivals){
      food+=L.plates[p].length;
      if(food>Flow.maxVisible)break;
      take++;
    }
    const extra=result.arrivals.length-take;
    const sites=extra?result.sites.slice(0,-extra):result.sites;
    const arrivals=extra?result.arrivals.slice(0,take):result.arrivals;
    return {sites,arrivals,geometry:key+'.'+take};
  }
  function fresh(n=0,previous=false,oldGravity=previous){
    const L=levels[n];
    const generation=previous&&L.spots?2:oldGravity&&(L.rims||L.seats)?1:0;
    const id=n+generation*levels.length;
    if(!initial[id])initial[id]=Flow.first(L,previous,oldGravity);
    return {level:n,where:L.pieces.map(()=>0),fill:[0,0,0,0],saucers:[null,null,null,null,null],
      status:'playing',cause:'',table:initial[id].map(b=>b.p),next:Flow.opening,removed:[],
      sites:initial[id],geometry:String(id),
      recipe:[L.lanes[0][0],L.lanes[1][0],null,null],open:[true,true,false,false],
      reserve:L.lanes.map(q=>q.slice(1)),finished:[[],[],[],[]],parked:0};
  }
  function copy(s){
    return {...s,where:s.where.slice(),fill:s.fill.slice(),saucers:s.saucers.slice(),open:s.open.slice(),
      recipe:s.recipe.slice(),reserve:s.reserve.map(v=>v.slice()),finished:s.finished.map(v=>v.slice())};
  }
  const count=(s,r)=>s.fill[r]%3;
  const target=(s,r)=>s.recipe[r]?s.recipe[r][count(s,r)]:null;
  const made=s=>s.finished.reduce((n,q)=>n+q.length,0);
  const waiting=s=>levels[s.level].plates.length-s.next;
  const remaining=(s,p)=>levels[s.level].plates[p].filter(o=>s.where[o.id]===0);
  const lid=(s,p)=>Math.max(0,(levels[s.level].covers[p]||0)-made(s));
  function lane(s,k){
    let r=-1;
    for(let i=0;i<4;i++)if(target(s,i)===k&&(r<0||count(s,i)>count(s,r)))r=i;
    return r;
  }
  function refill(s,r,legacy=false){
    if(!s.open[r]||s.recipe[r])return;
    const first=r%2;
    // Prefer the assigned queue. Once it runs out, any open skewer can
    // take a waiting ticket. Never move the other skewer's active recipe.
    const isolated=legacy&&!s.open[2]&&!s.open[3];
    for(const j of isolated?[first]:[first,1-first]){
      const q=s.reserve[j];if(!q.length)continue;
      let i=q.findIndex(k=>lane(s,k[0])===-1);
      if(i<0)i=0;
      s.recipe[r]=q.splice(i,1)[0];return;
    }
  }
  function openSlot(s,r){
    if((r!==2&&r!==3)||s.open[r]||s.status!=='playing')return null;
    const n=copy(s);n.open[r]=true;refill(n,r);return n;
  }
  function unlockTurn(s,r){
    const opened=openSlot(s,r);
    return opened?collect(opened):null;
  }
  const unlock=(s,r)=>unlockTurn(s,r)?.n||null;
  // These are alternatives, conditional on finishing r first. Two skewers
  // can preview the same final ticket, but only one can claim it.
  function nextTicket(s,r){
    if(!s.open[r]||!s.recipe[r])return null;
    const n=copy(s);n.recipe[r]=null;refill(n,r);return n.recipe[r];
  }
  function blocked(s,id){
    const L=levels[s.level],o=L.pieces[id];
    if(!o||s.where[id]===2)return 'gone';
    if(s.where[id]===1)return lane(s,o.type)>=0?'':'wait';
    if(!s.table.includes(o.p))return 'shelf';
    if(lid(s,o.p))return 'lid';
    if(L.ice[o.p]===o.j&&remaining(s,o.p).length>1)return 'ice';
    if(L.wheels.includes(o.p)&&remaining(s,o.p)[0].id!==id)return 'wheel';
    return '';
  }
  function visible(s){
    const a=[];for(const p of s.table)for(const o of levels[s.level].plates[p])if(s.where[o.id]===0)a.push(o);
    return a;
  }
  const ready=s=>s.saucers.filter(id=>id!==null&&!blocked(s,id));
  function candidates(s){
    if(s.status!=='playing')return [];
    return ready(s).concat(visible(s).filter(o=>!blocked(s,o.id)).map(o=>o.id));
  }
  // One physical flight. Old records also used this for manual saucer taps.
  function transfer(s,id,searching=false,legacy=false,mode='current'){
    if(s.status!=='playing'||!Number.isInteger(id)||blocked(s,id))return null;
    const L=levels[s.level],o=L.pieces[id],from=s.saucers.indexOf(id);
    const row=lane(s,o.type),slot=row<0?s.saucers.indexOf(null):-1;
    if(row<0&&(from>=0||slot<0))return null;
    const pos=row<0?-1:count(s,row),n=copy(s);
    if(row>=0){
      n.where[id]=2;n.fill[row]++;
      if(from!==-1)n.saucers[from]=null;
      if(pos===2){
        n.finished[row].push(n.recipe[row]);n.recipe[row]=null;refill(n,row,legacy);
        if(legacy)for(let r=0;r<4;r++)if(r!==row)refill(n,r,true);
      }
    }else{
      n.where[id]=1;n.saucers[slot]=id;n.parked++;
    }
    const emptied=from<0&&remaining(n,o.p).length===0;
    let arrivals=[],food=0;
    const retry=mode==='current'&&from<0&&!emptied&&waiting(s)>0&&
      visible(s).length-1+L.plates[s.next].length===Flow.maxVisible;
    if(emptied||retry){
      if(emptied)n.removed=s.removed.concat(o.p);
      if(searching&&s.next===L.plates.length){
        // Once the shelf is empty the positions cannot affect a hint.
        n.table=s.table.filter(p=>p!==o.p);
      }else{
        food=visible(s).length-1;
        const layout=slide(s,emptied?o.p:-1,food,mode);
        arrivals=layout.arrivals;
        if(emptied||arrivals.length){
          n.sites=layout.sites;n.geometry=layout.geometry;n.table=n.sites.map(b=>b.p);
          n.next+=arrivals.length;
        }
      }
    }
    if(made(n)===L.total)n.status='won';
    else if(L.coal&&n.parked>L.coal){n.status='lost';n.cause='coal'}
    else if(!n.saucers.includes(null)&&!ready(n).length){n.status='lost';n.cause='full'}
    else if(!candidates(n).length){n.status='lost';n.cause='stuck'}
    const lifted=pos===2?s.table.filter(t=>lid(s,t)===1):[];
    const thaw=from<0&&L.ice[o.p]!==undefined&&remaining(n,o.p).length===1;
    const spin=from<0&&!emptied&&L.wheels.includes(o.p);
    return {n,id,type:o.type,row,slot,from,pos,complete:pos===2,emptied,
      removed:emptied?o.p:-1,arrivals,food,incoming:arrivals[0]??-1,reveal:arrivals.length>0,lifted,thaw,spin};
  }
  // Scan left to right after EACH placement. Finishing a skewer can change
  // all targets, so never reserve a batch of ids from a stale snapshot.
  // Each pass frees a saucer and can never pull an item from a large plate.
  function collect(start){
    let n=start;
    const steps=[];
    while(n.status==='playing'){
      const id=ready(n)[0];
      if(id===undefined)break;
      const move=transfer(n,id);
      steps.push(move);
      n=move.n;
    }
    return {start,steps,n};
  }
  // A player's tap, all resulting flights, and the settled state form one
  // reversible turn. Only the tapped plate id belongs in new save records.
  function pick(s,id,searching=false){
    if(s.where[id]!==0)return null;
    const first=transfer(s,id,searching);
    if(!first)return null;
    const follow=collect(first.n);
    return {...first,n:follow.n,steps:[first,...follow.steps]};
  }
  function replay(level,ids,legacyLength=0,oldFeedLength=0,manualTrayLength=0,oldGravityLength=Math.max(oldFeedLength,manualTrayLength)){
    let s=fresh(level,oldFeedLength>0,oldGravityLength>0),history=[];
    const moves=Array.isArray(ids)?ids.slice(0,levels[level].pieces.length*2+2):[];
    const boundary=Math.min(moves.length,legacyLength);
    const feedBoundary=Math.min(moves.length,oldFeedLength);
    const manualBoundary=Math.min(moves.length,manualTrayLength);
    const gravityBoundary=Math.min(moves.length,oldGravityLength);
    let catchUp=null;
    for(const id of moves){
      const old=history.length<manualBoundary;
      if(!old&&s.where[id]===1)break;
      const mode=history.length<feedBoundary?'row':history.length<gravityBoundary?'pocket':'current';
      const next=id===-3||id===-4?openSlot(s,-id-1):transfer(s,id,false,history.length<boundary,mode)?.n;
      if(!next)break;
      s=next;history.push(id);
      if(history.length===boundary){
        // Old taps can include parking and taking the same piece again.
        // Finish replaying them before releasing any previously idle slot.
        for(let r=0;r<4;r++)refill(s,r);
        if(s.status==='lost'&&s.cause!=='coal'&&ready(s).length){
          s.status='playing';s.cause='';
        }
      }
      if(history.length===gravityBoundary||(history.length===feedBoundary&&s.removed.length)){
        // First restore the exact plate history, then fill any new side
        // openings without disturbing the player's existing pieces.
        const restored=history.length<gravityBoundary?'pocket':'current';
        if(restored==='current'){
          const resting=Flow.dropLoose(s.sites);
          if(resting!==s.sites){s.sites=resting;s.geometry+='~'}
        }
        const extra=Flow.feed(levels[level],s.sites,s.next,visible(s).length,null,[],restored);
        if(extra.arrivals.length){
          s.sites=extra.sites;s.table=s.sites.map(b=>b.p);
          s.next+=extra.arrivals.length;s.geometry+='+'+restored+extra.arrivals.length;
          if(s.cause==='stuck'&&visible(s).some(o=>!blocked(s,o.id))){
            s.status='playing';s.cause='';
          }
        }
      }
      if(history.length>=manualBoundary){
        const batch=collect(s);
        if(old&&history.length===moves.length&&batch.steps.length)catchUp=batch;
        s=batch.n;
      }
    }
    return {s,history,catchUp};
  }
  function rewind(ids,legacyLength=0,oldFeedLength=0,manualTrayLength=0,oldGravityLength=0){
    let j=ids.length-1;
    // A repeated id in the legacy prefix was a saucer tap. Undoing only
    // that tap would immediately collect it again. Keep all unlocked slots.
    while(j>=0&&(ids[j]<0||(j<manualTrayLength&&ids.indexOf(ids[j])<j)))j--;
    const keep=(v,i)=>j<0||i<j||v<0;
    const shorten=n=>n?ids.slice(0,n).filter(keep).length:0;
    return {moves:ids.filter(keep),legacyLength:shorten(legacyLength),
      oldFeedLength:shorten(oldFeedLength),manualTrayLength:shorten(manualTrayLength),
      oldGravityLength:shorten(oldGravityLength)};
  }
  const undo=ids=>rewind(ids).moves;
  function priorities(s){
    const L=levels[s.level];
    return candidates(s).map(id=>{
      const o=L.pieces[id],r=lane(s,o.type),left=remaining(s,o.p).length;
      const place=s.where[id]===1;
      let v=place?120:r>=0?50+count(s,r)*9:0;
      v-=left*3;
      if(!place&&L.wheels.includes(o.p))v+=3;
      if(!place&&L.ice[o.p]!==undefined&&left===2)v+=4;
      if(!place&&left===1)v+=7;
      if(r<0&&L.coal&&s.parked>=L.coal)v=-100;
      return {id,v};
    }).filter(o=>o.v>-99).sort((a,b)=>b.v-a.v||a.id-b.id).map(o=>o.id);
  }
  function greedy(s){const ids=priorities(s);return ids.length?ids[0]:null}
  function solve(s,limit=2400){
    let visits=0;
    const bad=new Set();
    function step(state){
      if(state.status==='won')return [];
      if(state.status!=='playing'||++visits>limit)return null;
      const k=(waiting(state)?state.geometry:'')+'|'+state.where.join('')+'/'+state.fill.join('.')+'/'+state.parked+'/'+
        state.recipe.map(q=>q?q.join(''):'-').join('.')+'/'+state.reserve.map(q=>q.join('.')).join('/');
      if(bad.has(k))return null;
      const q=priorities(state);
      for(const id of q){
        const m=pick(state,id,true);
        if(!m)continue;
        const later=step(m.n);
        if(later)return [id].concat(later);
        if(visits>limit)return null;
      }
      bad.add(k);return null;
    }
    const plan=step(s);
    return {plan,visits};
  }
  function rollbackDistance(s,moves,budget=1600,legacyLength=0,oldFeedLength=0,manualTrayLength=0,oldGravityLength=0){
    let list=moves,left=budget;
    for(let distance=1;distance<=moves.length&&left>0;distance++){
      const prevRun=rewind(list,legacyLength,oldFeedLength,manualTrayLength,oldGravityLength);
      const short=prevRun.moves;
      if(short.length===list.length)break;
      ({legacyLength,oldFeedLength,manualTrayLength,oldGravityLength}=prevRun);
      const prev=replay(s.level,short,legacyLength,oldFeedLength,manualTrayLength,oldGravityLength).s;
      const trial=solve(prev,Math.min(320,left));
      if(trial.plan)return distance;
      left-=trial.visits;list=short;
    }
    return 0;
  }
  return {levels,names,chapters,kinds,book,fresh,count,target,made,waiting,remaining,lid,lane,unlock,unlockTurn,
    blocked,visible,ready,candidates,pick,replay,undo,rewind,greedy,priorities,solve,rollbackDistance,nextTicket};
}
module.exports={createRules,decode,names,book,chapters};
