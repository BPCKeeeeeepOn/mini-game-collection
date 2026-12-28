'use strict'
// The fixed coordinate and length never change. One move is a continuous
// slide of any positive distance without crossing a wall or another cat.
const N=6;
function make(level){
 const fixed=new Uint8Array(36);
 for(const i of level.stones)fixed[i]=1;
 const bodies=level.cats.map(([axis,line,at,len],id)=>({id,axis,line,at,len,step:axis?N:1,base:axis?line:line*N}));
 const init=bodies.map(b=>b.at);
 function map(pos){
  const board=new Uint8Array(fixed);
  for(let j=0;j<bodies.length;j++){
   const b=bodies[j];
   for(let n=0,i=b.base+pos[j]*b.step;n<b.len;n++,i+=b.step)board[i]=j+2;
  }
  return board;
 }
 function valid(pos){
  if(!Array.isArray(pos)||pos.length!==bodies.length)return false;
  const occupied=new Uint8Array(fixed);
  for(const b of bodies){
   let t=pos[b.id];if(!Number.isInteger(t)||t<0||t+b.len>N)return false;
   for(let i=0;i<b.len;i++){const k=b.base+(t+i)*b.step;if(occupied[k])return false;occupied[k]=1}
  }
  return true
 }
 function bounds(pos,i,board=map(pos)){
  const b=bodies[i];let lo=pos[i],hi=lo;
  while(lo>0&&!board[b.base+(lo-1)*b.step])lo--;
  while(hi+b.len<N&&!board[b.base+(hi+b.len)*b.step])hi++;
  return [lo,hi]
 }
 function door(board){return level.bells.every(k=>board[k]>2)}
 const done=pos=>pos[0]===N-bodies[0].len&&door(map(pos));
 const code=pos=>pos.join('');
 function solve(pos=init,limit=38000){
  if(!valid(pos))return null;
  const root=code(pos),queue=[{p:pos,prev:-1}],visited=new Set([root]);
  for(let head=0;head<queue.length&&head<limit;head++){
    const p=queue[head].p,board=map(p);
    if(p[0]===N-bodies[0].len&&door(board)){
      const moves=[];for(let j=head;j>0;j=queue[j].prev)moves.push(queue[j].m);
      return moves.reverse();
    }
    for(let i=0;i<bodies.length;i++){
      const [lo,hi]=bounds(p,i,board);
      for(let t=hi;t>=lo;t--){
        if(t===p[i])continue;
        const key=code(p.slice(0,i))+t+code(p.slice(i+1));
        if(visited.has(key))continue;
        const next=p.slice();next[i]=t;visited.add(key);queue.push({p:next,prev:head,m:[i,t]});
      }
    }
  }
  return null
 }
 return {init,bodies,map,valid,bounds,door,done,solve};
}
module.exports={make,N};
