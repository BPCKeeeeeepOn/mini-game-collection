'use strict'
// Ports named clockwise. 1=N 2=E 4=S 8=W. A bridge routes both
// axes independently so one lit axis cannot power the other by accident.
const bits=[1,2,4,8];
function rot(mask,amount=1){const n=((amount%4)+4)%4;return ((mask<<n)|(mask>>(4-n)))&15}
const period=m=>m===0||m===15?1:m===5||m===10?2:4;
function neighbor(i,d,w,h){
 const x=i%w,y=Math.floor(i/w);
 return d===0?(y?i-w:-1):d===1?(x===w-1?-1:i+1):d===2?(y===h-1?-1:i+w):x?i-1:-1;
}
function fire(l,tiles){
 const w=l.w,h=l.h,lit=tiles.map(()=>0),dist=tiles.map(()=>-1),list=[];
 const add=(i,inbound,d)=>{
  const ports=l.cross.includes(i)?tiles[i]&(inbound&5?5:10):tiles[i];
  if((lit[i]&ports)===ports)return;
  if(!lit[i])dist[i]=d;
  lit[i]|=ports;list.push([i,ports,d]);
 };
 add(l.source,15,0);
 for(let q=0;q<list.length;q++){
  const [i,ports,t]=list[q];
  for(let d=0;d<4;d++)if(ports&bits[d]){
   const j=neighbor(i,d,w,h);
   if(j!==-1&&(tiles[j]&bits[(d+2)%4]))add(j,bits[(d+2)%4],t+1)
  }
 }
 const on=l.lights.filter(i=>lit[i]).length;
 const closed=tiles.every((m,i)=>!m||lit[i]===m);
 return {lit,dist,on,closed,won:on===l.lights.length&&closed}
}
function locked(l,i){return l.anchors.includes(i)||period(l.solved[i])===1}
function rotate(l,tiles,i){
 if(i<0||i>=tiles.length||locked(l,i))return false;
 tiles[i]=rot(tiles[i]);
 const link=l.links.find(p=>p[0]===i||p[1]===i);
 if(link){const j=link[0]===i?link[1]:link[0];tiles[j]=rot(tiles[j])}
 return true
}
function route(l,tiles){
 const moves=[];
 for(let i=0;i<tiles.length;i++){
  if(locked(l,i)||l.links.some(p=>p[1]===i))continue;
  let m=tiles[i];for(let k=0;k<3&&m!==l.solved[i];k++){moves.push(i);m=rot(m)}
 }
 return moves
}
function valid(l,tiles){
 if(!Array.isArray(tiles)||tiles.length!==l.solved.length)return false;
 for(let i=0;i<tiles.length;i++){
  const m=l.solved[i];if(locked(l,i)&&tiles[i]!==m)return false;
  if(!bits.some((_,n)=>rot(m,n)===tiles[i]))return false;
 }
 return l.links.every(([a,b])=>bits.some((_,j)=>rot(l.solved[a],j)===tiles[a]&&rot(l.solved[b],j)===tiles[b]));
}
module.exports={rot,bits,period,fire,neighbor,rotate,locked,route,valid}
