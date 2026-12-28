'use strict';
const Cat=require('../src/games/cat.logic');
const {rng,shuffle}=require('../src/core/util');
function makeSet(){
 const random=rng(4551139),r=n=>Math.floor(random()*n);
 const pick=a=>a[r(a.length)];
 const cache=new Map();
 function next(stones,bells){
  const room={cats:[[0,2,4,2]],stones:[],bells:[]},used=Array(36).fill(false),path=[];
  function mark(a,k,v,n){for(let i=v;i<v+n;i++)used[a?k+i*6:k*6+i]=true}
  mark(0,2,4,2);
  for(let i=0;i<stones;i++){
   const pool=used.map((_,i)=>i).filter(id=>!used[id]&&Math.floor(id/6)!==2);
   const p=pick(pool);used[p]=true;room.stones.push(p);
  }
  const count=8+r(5);
  for(let j=0;j<85&&room.cats.length<count;j++){
   const a=r(2),k=r(6),len=random()<.29?3:2,v=r(7-len);
   if(a===0&&k===2)continue;
   if(used[a?k+v*6:k*6+v]||used[a?k+(v+1)*6:k*6+v+1]||len===3&&used[a?k+(v+2)*6:k*6+v+2])continue;
   room.cats.push([a,k,v,len]);mark(a,k,v,len);
  }
  if(room.cats.length<7)return;
  const engine=Cat.make(room),B=engine.bodies;
  for(const b of shuffle(B.slice(1),random)){
   if(room.bells.length>=bells)break;
   const i=b.base+(b.at+r(b.len))*b.step;
   if(Math.floor(i/6)!==2)room.bells.push(i);
  }
  if(room.bells.length!==bells)return;
  // Enumerate all configurations reachable from the home arrangement.
  // Run a second BFS from *every* configuration at the exit. Its distance
  // labels are exact par values, including pressure pad alternatives.
  const queue=[engine.init],table=new Map([[engine.init.join(''),0]]),edges=[],goals=[];
  const canMove=new Set();
  for(let i=0;i<queue.length;i++){
   if(queue.length>2900)return;
   const p=queue[i],board=engine.map(p);edges.push([]);
   if(p[0]===4&&engine.door(board))goals.push(i);
   for(let j=0;j<B.length;j++){
    const [lo,hi]=engine.bounds(p,j,board);
    if(lo!==hi)canMove.add(j);
    for(let t=lo;t<=hi;t++)if(p[j]!==t){
      const q=p.slice();q[j]=t;const key=q.join('');
      let n=table.get(key);if(n===undefined){n=queue.length;table.set(key,n);queue.push(q)}
      edges[i].push(n);
    }
   }
  }
  if(!canMove.has(0)||queue.length<12||canMove.size<B.length-3)return;
  const dist=new Int16Array(queue.length);dist.fill(-1);for(const id of goals)dist[id]=0;
  for(let k=0;k<goals.length;k++){const id=goals[k];for(const j of edges[id])if(dist[j]<0){dist[j]=dist[id]+1;goals.push(j)}}
  const best=[];
  for(let i=0;i<queue.length;i++){
   const p=queue[i];if(p[0]>1||dist[i]<3)continue;
   const board=engine.map(p);
   if(bells&&room.bells.some(k=>board[k]!==0))continue;
   if(![15,16,17].some(k=>board[k]>2))continue;
   if(edges[i].length>13&&dist[i]>5)continue;
   if(!best[dist[i]]||random()<.23)best[dist[i]]=i;
  }
  return best.map((id,par)=>({cats:room.cats.map((b,j)=>[b[0],b[1],queue[id][j],b[3]]),stones:room.stones,bells:room.bells,par}));
 }
 const start={cats:[[0,2,0,2],[1,3,1,2],[0,0,0,2],[1,5,0,2],[0,3,1,2],[1,4,3,3],[0,5,0,3],[1,0,3,2]],stones:[],bells:[],par:2};
 const out=[start],seen=new Set();
 function select(par,rocks,bells){
  const key=rocks+'-'+bells;
  if(!cache.has(key))cache.set(key,[]);
  const stock=cache.get(key);
  const choose=()=>{
   const group=stock.find(bucket=>bucket[par]&&!seen.has(bucket));
   if(group){seen.add(group);return group[par]}
  };
  let result=choose();
  if(result)return result;
  for(let k=0;k<1700;k++){
   const row=next(rocks,bells);
   if(row){
    stock.push(row);if(row[par]){seen.add(row);return row[par]}
   }
  }
  for(let b=par-1;b>=3;b--){
   const row=stock.find(e=>e[b]&&!seen.has(e));
   if(row){seen.add(row);return row[b]}
  }
  throw Error('No cat level '+[par,rocks,bells]);
 }
 const goals=[2,4,5,6,7,8, 6,7,8,9,10,11, 7,8,9,10,11,12, 9,10,11,12,13,14, 11,12,13,14,15,16];
 for(let i=1;i<60;i++){
  const n=i<30?i:7+r(23);
  const par=goals[n];
  let rocks=n<6?0:n<12?1:n<18?0:n<24?1:n%2;
  let bells=n<12?0:n<24?1:2;
  const lv=select(par,rocks,bells);
  out.push(lv);
 }
 for(let i=0;i<out.length;i++){
  const lv=out[i],e=Cat.make(lv),sol=e.solve();
  if(!sol||sol.length!==lv.par)throw Error('cat '+i);
  lv.limit=lv.par+Math.max(4,Math.ceil(lv.par*.55));
 }
 return out
}
module.exports=makeSet;
if(require.main===module){
 const t=Date.now();const a=makeSet();
 require('fs').writeFileSync('src/games/cat.levels.json',JSON.stringify(a,null,0)+'\n');
 console.log(a.map(k=>k.par).join(','),(Date.now()-t)/1000);
}
