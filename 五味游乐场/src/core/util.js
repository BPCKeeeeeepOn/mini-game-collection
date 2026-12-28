'use strict'
const W=432,H=864,TAU=Math.PI*2;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const lerp=(a,b,t)=>a+(b-a)*t;
const remap=t=>clamp(t,0,1);
const ease=t=>1-Math.pow(1-remap(t),3);
const smooth=t=>(3-2*remap(t))*remap(t)**2;
const back=t=>{t=remap(t)-1;return 1+2.70158*t*t*t+1.70158*t*t};
const copy=obj=>JSON.parse(JSON.stringify(obj));
function rng(seed){
  let a=seed>>>0;
  return ()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return a/4294967296}
}
function shuffle(a,random){
  const c=a.slice();
  for(let i=c.length-1;i>0;i--){const j=Math.floor(random()*(i+1)),z=c[i];c[i]=c[j];c[j]=z}
  return c
}
function day(){const dt=new Date();return dt.getFullYear()*10000+(dt.getMonth()+1)*100+dt.getDate()}
const inside=(p,x,y,w,h)=>p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+h;
const pad=n=>('0'+n).slice(-2);
function hash(str){
 let h=0x811c9dc5;
 for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),0x01000193);
 return h>>>0
}
module.exports={W,H,TAU,clamp,lerp,remap,ease,smooth,back,copy,rng,shuffle,day,inside,pad,hash};
