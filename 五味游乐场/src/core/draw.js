'use strict';
const {TAU,clamp}=require('./util');
const fontFamily='"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Heiti SC",sans-serif';
class Paint {
 constructor(ctx,art){this.c=ctx;this.art=art}
 grad(x,y,tx,ty,...colors){const g=this.c.createLinearGradient(x,y,tx,ty);for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i]);return g}
 vert(y,h,...colors){return this.grad(0,y,0,y+h,...colors)}
 radial(x,y,r,...colors){const g=this.c.createRadialGradient(x,y,0,x,y,r);for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i]);return g}
 ink(color,rim,lw=1){const c=this.c;if(color){c.fillStyle=color;c.fill()}if(rim){c.strokeStyle=rim;c.lineWidth=lw;c.stroke()}}
 box(x,y,w,h,r,color,rim,lw){
  const c=this.c;r=Math.max(0,Math.min(w*.5,h*.5,r));
  c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.arcTo(x+w,y,x+w,y+r,r);c.lineTo(x+w,y+h-r);c.arcTo(x+w,y+h,x+w-r,y+h,r);c.lineTo(x+r,y+h);c.arcTo(x,y+h,x,y+h-r,r);c.lineTo(x,y+r);c.arcTo(x,y,x+r,y,r);c.closePath();
  this.ink(color,rim,lw);
 }
 fill(x,y,w,h,col){this.c.fillStyle=col;this.c.fillRect(x,y,w,h)}
 oval(x,y,rx,ry,col,st,lw){
   const c=this.c;if(!(rx>0&&ry>0))return;c.beginPath();
   if(typeof c.ellipse==='function')c.ellipse(x,y,rx,ry,0,0,TAU);
   else {c.save();c.translate(x,y);c.scale(rx,ry);c.arc(0,0,1,0,TAU);c.restore()}
   this.ink(col,st,lw)
 }
 disk(x,y,r,col,st,lw){if(r<=0)return;const c=this.c;c.beginPath();c.arc(x,y,r,0,TAU);this.ink(col,st,lw)}
 arc(x,y,r,start,end,col,lw,ccw=false){if(r<=0)return;const c=this.c;c.beginPath();c.arc(x,y,r,start,end,ccw);this.ink(0,col,lw)}
 line(x,y,x2,y2,col,lw=1){const c=this.c;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);this.ink(0,col,lw)}
 poly(coords,col,st,lw,close=true){
  const c=this.c;c.beginPath();c.moveTo(coords[0],coords[1]);for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  if(close)c.closePath();this.ink(col,st,lw)
 }
 text(s,x,y,size,col,weight=700,align='center',limit=420,rim='',stroke=3){
  const c=this.c;
    c.textAlign=align;c.textBaseline='middle';
    c.font=(weight>=650?'bold ':'')+size+'px '+fontFamily;
    const w=c.measureText(String(s)).width;
    if(w>limit)c.font=(weight>=650?'bold ':'')+Math.max(7,Math.floor(size*limit/w))+'px '+fontFamily;
    if(rim){c.lineWidth=stroke;c.strokeStyle=rim;c.strokeText(String(s),x,y)}
    c.fillStyle=col;c.fillText(String(s),x,y);
 }
 tr(x,y,a=0,s=1,sy=s){const c=this.c;c.save();c.translate(x,y);if(a)c.rotate(a);if(s!==1||sy!==1)c.scale(s,sy)}
 end(){this.c.restore()}
 alpha(f){this.c.save();this.c.globalAlpha*=clamp(f,0,1)}
 clip(x,y,w,h,r=0){this.c.save();this.box(x,y,w,h,r);this.c.clip()}
 shadow(col,blur=6,y=2,x=0){const c=this.c;c.shadowColor=col;c.shadowBlur=blur;c.shadowOffsetX=x;c.shadowOffsetY=y}
 clean(){const c=this.c;c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetX=0;c.shadowOffsetY=0}
 img(i,x,y,w,h,a=0,stretch=false){
   const v=this.art.frames[i];if(!v||w<=0||h<=0)return;
   const [u,t,sw,sh]=v;
   const k=Math.min(w/sw,h/sh);if(!stretch){w=sw*k;h=sh*k}
   this.tr(x,y,a);this.c.drawImage(this.art.atlas,u,t,sw,sh,-w/2,-h/2,w,h);this.end()
 }
 glow(x,y,r,col='rgba(255,225,91,.55)'){if(r>0)this.disk(x,y,r,this.radial(x,y,r,col,'rgba(255,227,127,0)'))}
 star(x,y,s,on=true,fill=null,edge=null,turn=0){
   const pts=[];for(let i=0;i<10;i++){const a=turn+i*TAU/10-Math.PI/2,d=i%2?s*.54:s;pts.push(x+Math.cos(a)*d,y+Math.sin(a)*d)}
   this.poly(pts,fill||(on?this.vert(y-s,2*s,'#fff9a3','#ffcf3d','#fb8b16'):'#b69b7d5c'),edge||(on?'#aa5816':'#bda98f'),Math.max(1,s*.105));
   if(on&&s>9)this.line(x-.31*s,y-.25*s,x-.11*s,y-.28*s,'#fffbd9',s*.125)
 }
 sparkle(x,y,r,c='#fff7c3',a=0){
  this.tr(x,y,a);this.poly([0,-r,.19*r,-.22*r,.74*r,0,.19*r,.19*r,0,r,-.19*r,.19*r,-.74*r,0,-.2*r,-.22*r],c);this.end()
 }
 icon(name,x,y,s,col,turn=0){
  const c=this.c;this.tr(x,y,turn,s/24);const l=(a,b,d,e,w=2.6)=>this.line(a,b,d,e,col,w);
  const p=(a,f=false,w=2.6)=>this.poly(a,f?col:null,f?null:col,w,f);
  const dot=(a,b,r,f=false)=>this.disk(a,b,r,f?col:null,f?null:col,2.3);
  const arc=(a,b,r,f,t,z=false)=>this.arc(a,b,r,f,t,col,2.35,z);
  switch(name){
   case 'pause':this.box(-7.4,-8.9,5.2,17.8,1.6,col);this.box(2.2,-8.9,5.2,17.8,1.6,col);break;
   case 'play':p([-6,-9,9,0,-6,9],true);break;
   case 'right':p([-3,-7,4,0,-3,7],false,3);break;
   case 'left':p([3,-7,-4,0,3,7],false,3);break;
   case 'close':l(-6,-6,6,6,3.1);l(-6,6,6,-6,3.1);break;
   case 'ok':p([-8,0,-3,6,9,-7],false,3.3);break;
   case 'home':p([-11,-1,0,-10,11,-1,8,-1,8,9,2.5,9,2.5,2,-2.5,2,-2.5,9,-8,9,-8,-1],true);break;
   case 'back':p([-1,-7,-8,0,-1,7],false,3.2);l(-7,0,9,0,3);break;
   case 'help':dot(0,0,10);arc(0,-3,3,-3.1,1.2);l(1,-.2,0,1.8);dot(0,5.8,1.42,true);break;
   case 'hint':arc(0,-3,6.8,2.5,.64);l(-5.4,1,-3.2,5);l(5.4,1,3.2,5);l(-3.3,5,3.3,5);l(-2,9,2,9);break;
   case 'undo':p([-3,-8,-10,-2,-3,4],false,2.9);l(-9,-2,4.4,-2);arc(4,3,5,-TAU/4,TAU/4);l(4,8,-.6,8);break;
   case 'again':arc(0,0,8,-2.34,2.70);p([-9,-9,-7,-2,-1,-6],true);break;
   case 'grid':for(const i of [-5,5])for(const j of [-5,5])this.box(i-3.9,j-3.9,7.8,7.8,2,col);break;
   case 'sound':case 'muted':p([-10,-3,-6,-3,.4,-9,.4,9,-6,3,-10,3],true);
    if(name==='sound'){arc(-.3,0,5,-.85,.85);arc(-.3,0,10,-.82,.82)}else{l(4,-3,10,3,2.2);l(4,3,10,-3,2.2)}break;
   case 'music':p([-4,6,-4,-6,8,-9,8,3],false,2.8);this.oval(-6.8,6.2,4.4,3.8,col);this.oval(5.2,3.7,4.4,3.8,col);l(-3,-3,7,-5.5);break;
   case 'lock':arc(0,-3.5,5.1,Math.PI,TAU);l(-5,-3,-5,-1);l(5,-3,5,-1);this.box(-8.2,-2,16.4,11.5,2.8,col);break;
   case 'tune':for(const i of [-6,0,6]){l(-9,i,9,i,2);dot(i?-3:4,i,2.9,true)}break;
   case 'paw':this.oval(0,4.5,7.3,5.6,col);for(const d of [-1,1]){this.oval(d*3.4,-6,2.8,3.6,col);this.oval(d*8.8,-1.7,2.3,3.1,col)}break;
   case 'swap':p([-9,-4,9,-4,4,-9]);p([9,4,-9,4,-4,9]);break;
   case 'fast':p([-10,-7,0,0,-10,7],true);p([0,-7,10,0,0,7],true);break;
   case 'time':dot(0,1,8.4);l(0,1,0,-4);l(0,1,4,2);l(-2,-10,2,-10);break;
   case 'infinite':c.beginPath();c.moveTo(0,0);c.bezierCurveTo(13,-17,14,17,0,0);c.bezierCurveTo(-14,-17,-13,17,0,0);this.ink(null,col,2.7);break;
   case 'arrow':p([-10,-2,1,-2,1,-6,10,0,1,6,1,2,-10,2],true);break;
   case 'heart':c.beginPath();c.moveTo(0,10);c.bezierCurveTo(-25,-6,-4,-15,0,-5);c.bezierCurveTo(4,-15,25,-6,0,10);this.ink(col);break;
   case 'day':this.box(-9,-7,18,16,3,0,col,2.3);l(-5,-10,-5,-4);l(5,-10,5,-4);l(-9,-1,9,-1);dot(0,4,2.1,true);break;
   case 'medal':p([-5,1,-8,10,0,7,8,10,5,1],true);dot(0,-3,7,true);break;
   case 'bolt':p([2,-11,-8,1,-1,1,-4,11,8,-2,1,-2],true);break;
  }
  this.end()
 }
 arrow(x1,y1,x2,y2,col='#fff6b4',size=1){
  const a=Math.atan2(y2-y1,x2-x1),d=Math.hypot(x2-x1,y2-y1);
  this.tr(x1,y1,a);this.line(0,0,d-6,0,'#63280080',7*size);this.line(0,0,d-6,0,col,4*size);
  this.icon('arrow',d-8,0,24*size,col);this.end()
 }
}
module.exports={Paint};
