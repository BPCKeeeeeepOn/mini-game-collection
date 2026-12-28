'use strict';
const {TAU,ease,remap}=require('./util');
function feedback(){
 const bits=[];let bump=0,calm=false;
 function spawn(x,y,colors,size=1,k='burst'){
  if(calm)return;
  const count=Math.floor((k==='rain'?48:11)*size);
  for(let i=0;i<count;i++){
   const u=Math.random(),a=TAU*i/count,sp=(60+u*144)*size;
   bits.push({k,x:k==='rain'?Math.random()*432:x,y:k==='rain'?-Math.random()*200:y,
    vx:k==='rain'?Math.random()*100-50:Math.cos(a)*sp,vy:k==='rain'?180+Math.random()*235:Math.sin(a)*sp-58,
    c:colors[i%colors.length],r:2+u*5,age:0,life:k==='rain'?3:.34+.43*u,a});
  }
  if(bits.length>144)bits.splice(0,bits.length-144);
 }
 function number(s,x,y,col='#fff7c3',size=22){
  bits.push({k:'txt',s,x,y,age:0,life:calm?.55:.84,r:size,c:col,vx:0,vy:calm?0:-54})
 }
 function step(dt){
  bump=Math.max(0,bump-dt*2.8);
  for(let i=bits.length-1;i>=0;i--){
    const b=bits[i];b.age+=dt;if(b.age>=b.life){bits.splice(i,1);continue}
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.k==='burst')b.vy+=330*dt;
    if(b.k==='rain')b.x+=Math.sin(b.age*7+b.a)*.55;
  }
 }
 function paint(p,layer){
  for(const b of bits){
   if((b.k==='rain')!==layer)continue;
   const t=remap(b.age/b.life);p.alpha(remap((1-t)*3));
   if(b.k==='txt')p.text(b.s,b.x,b.y,b.r*(calm?1:1+.24*Math.sin(Math.min(t*6,1)*Math.PI)),b.c,800,'center',225,'rgba(48,25,24,.75)',4);
   else if(b.k==='rain'){
    p.tr(b.x,b.y,b.a+t*11);p.box(-3,-6,6,12,1.5,b.c);p.end()
   }else if(b.k==='ring')p.disk(b.x,b.y,1+ease(t)*b.r*2.1,null,b.c,.8);
   else p.sparkle(b.x,b.y,b.r*1.55*(1-.7*t),b.c,b.a+t*3);
   p.end();
  }
 }
 return {spawn,number,step,paint,hit:(n=.65)=>{if(!calm)bump=Math.max(n,bump)},drift:t=>[Math.sin(t*75)*bump*bump*4,Math.cos(t*117)*bump*bump*4],
  clear(){bits.length=0;bump=0},set(v){calm=v;if(v){bits.length=0;bump=0}},get busy(){return bits.length||bump>0}};
}
module.exports={feedback};
