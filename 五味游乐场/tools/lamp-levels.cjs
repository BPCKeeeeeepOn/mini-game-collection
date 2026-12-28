'use strict';
const Lamp=require('../src/games/lamp.logic');
const {rng,shuffle}=require('../src/core/util');
const {bits,neighbor,period,rot}=Lamp;
// An acyclic port graph with k bridges has V+k-1 links. Every lit solution
// therefore pairs all ports. Count orientations with matching boundaries.
function unique(l){
 const {w,h,solved:t}=l,n=w*h,board=Array(n).fill(0);
 let count=0;
 function orient(i){
  if(count>1)return;
  if(i===n){if(Lamp.fire(l,board).won)count++;return}
  let m=t[i];const x=i%w,y=Math.floor(i/w);
  const link=l.links.find(q=>q.includes(i));
  const earlier=link&&link.find(j=>j<i);
  for(let k=0;k<(Lamp.locked(l,i)?1:period(m));k++,m=rot(m)){
   if(!!(m&1)!==!!(y&&board[i-w]&4)||!!(m&8)!==!!(x&&board[i-1]&2))continue;
   if(!x&&(m&8)||x===w-1&&(m&2)||!y&&(m&1)||y===h-1&&(m&4))continue;
   if(earlier!=null&&rot(t[earlier],k)!==board[earlier])continue;
   board[i]=m;orient(i+1);
  }
 }
 orient(0);return count===1;
}
function makeSet(){
 const rnd=rng(900113),rand=n=>Math.floor(rnd()*n);
 function attempt(lv){
  const chapter=Math.floor(lv/6),step=lv%6;
  const w=[3+(step>=3?1:0),4,5,5,6][chapter];
  const h=[3+(step>=2?1:0),4+(step>=3?1:0),5+(step>=4?1:0),5+(step>=2?1:0),6+(step>=4?1:0)][chapter];
  const n=w*h,ids=Array.from({length:n},(_,i)=>i);
  const middle=shuffle(ids.filter(i=>i>=w&&i<n-w&&i%w!==0&&i%w!==w-1),rnd);
  const cross=chapter>=2?middle.slice(0,chapter===4?(step>=2?2:1):1):[];
  const holes=chapter>0?shuffle(ids.filter(i=>!cross.includes(i)&&cross.every(q=>!bits.some((_,d)=>neighbor(q,d,w,h)===i))),rnd).slice(0,chapter===1?step%2+1:step%3):[];
  const source=w*(h-1)+Math.floor(w/2);
  if(holes.includes(source))return;
  const root=Array.from({length:n*2},(_,i)=>i);
  const find=i=>root[i]===i?i:(root[i]=find(root[i]));
  const slot=(i,d)=>cross.includes(i)&&d%2?i+n:i;
  const edges=[],mandatory=[],solved=Array(n).fill(0);
  for(let i=0;i<n;i++)if(!holes.includes(i))for(const d of [1,2]){
    const j=neighbor(i,d,w,h);
    if(j<0||holes.includes(j))continue;
    (cross.includes(i)||cross.includes(j)?mandatory:edges).push([i,j,d]);
  }
  for(const [i,j,d] of mandatory.concat(shuffle(edges,rnd))){
    const a=find(slot(i,d)),b=find(slot(j,d));if(a===b)continue;
    root[a]=b;solved[i]|=bits[d];solved[j]|=bits[(d+2)%4];
  }
  const all=ids.filter(i=>!holes.includes(i));
  if(all.some(i=>find(i)!==find(source)||!solved[i])||cross.some(i=>solved[i]!==15))return;
  const lights=all.filter(i=>i!==source&&bits.includes(solved[i]));
  if(lights.length<Math.min(3,w-1)||lights.length>Math.ceil(n*.48)||solved[source]===15)return;
  const anchors=[source,...shuffle(lights,rnd).slice(0,chapter===0?lights.length:Math.ceil(lights.length*.66))];
  const l={w,h,solved,source,lights,anchors,cross,links:[]};
  const turns=shuffle(all.filter(i=>!Lamp.locked(l,i)),rnd);
  if(chapter>=3){
   const pairable=turns.filter(i=>period(solved[i])===4&&!lights.includes(i));
   const want=step>=3||chapter===4?2:1;if(pairable.length<want*2)return;
   for(let j=0;j<want;j++)l.links.push([pairable[j*2],pairable[j*2+1]]);
  }
  if(!Lamp.fire(l,solved).won||!unique(l))return;
  let want=[2,4,5,7,8,9, 9,10,11,12,14,15, 14,16,17,19,20,22, 19,20,21,23,25,26, 25,27,29,31,34,37][lv];
  const singles=turns.filter(i=>!l.links.some(v=>v[1]===i));
  if(singles.reduce((s,i)=>s+period(solved[i])-1,0)<want)return;
  const tiles=solved.slice();
  if(lv===0){
    const key=turns.filter(i=>neighbor(source,0,w,h)===i||neighbor(source,1,w,h)===i||neighbor(source,3,w,h)===i);
    if(!key.length)return;
    const i=key[0];tiles[i]=rot(solved[i],-1);want--;
  }
  for(let j=0;want&&j<3;j++)for(const i of singles){
   if(!want)break;
   if(j===0&&rnd()<.22&&lv>2)continue;
   if(rot(tiles[i],-1)===solved[i])continue;
   tiles[i]=rot(tiles[i],-1);
   const q=l.links.find(a=>a[0]===i);
   if(q)tiles[q[1]]=rot(tiles[q[1]],-1);want--;
  }
  if(want>0||Lamp.fire(l,tiles).won)return;
  const visits=Lamp.route(l,tiles);
  const test=tiles.slice();for(const u of visits)Lamp.rotate(l,test,u);
  if(!Lamp.fire(l,test).won||!Lamp.valid(l,tiles))throw Error('invalid links');
  l.tiles=tiles;l.par=visits.length;l.limit=l.par+Math.max(4,Math.ceil(l.par*.55));
  return l;
 }
 const list=[],seen=new Set();
 for(let i=0;i<60;i++){
  let entry,n=i<30?i:5+rand(25);
  for(let j=0;j<1100&&!entry;j++){const l=attempt(n);if(l&&!seen.has(l.solved.join('.')))entry=l}
  if(!entry)throw Error('no lantern '+n);
  seen.add(entry.solved.join('.'));list.push(entry);
 }
 return list;
}
module.exports=makeSet;
if(require.main===module){
 const list=makeSet();
 require('fs').writeFileSync('src/games/lamp.levels.json',JSON.stringify(list)+'\n');
 console.log(list.map(l=>l.par).join(','));
}
