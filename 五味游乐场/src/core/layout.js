'use strict';
const {W,H}=require('./util');
function fit(v){
 const top=v.top||0,bottom=v.bottom||0,left=v.left||0,right=v.right||0,
       w=v.width-left-right,h=v.height-top-bottom;
 const sx=Math.min(w/W,h/H*1.14),sy=Math.min(h/H,sx*1.105);
 return {sx,sy,x:left+(w-sx*W)/2,y:top+(h-sy*H)/2};
}
function base(p,v,im,tone){
 const f=fit(v),c=p.c;
 c.save();p.fill(0,0,v.width,v.height,tone);
 const dw=W*f.sx,dh=H*f.sy;
 if(dw<v.width-1||dh<v.height-1){
  c.globalAlpha=.45;c.drawImage(im,0,0,v.width,v.height);c.globalAlpha=1;
  p.fill(0,0,v.width,v.height,'rgba(18,8,26,.42)');
 }
 c.translate(f.x,f.y);c.scale(f.sx,f.sy);
 const top=(f.y/f.sy),bot=(v.height-f.y-dh)/f.sy;
 const bleed=im===p.art.home?Math.min(top,26):top;
 // Reserve the native capsule strip without stretching the first row of the
 // illustration. On the cover only, extend the painted upper sky by mirroring.
 if(top>bleed){
  p.tr(0,-bleed,0,1,-1);c.drawImage(im,0,0,W,H+bleed+bot);p.end()
 }
 c.drawImage(im,0,-bleed,W,H+bleed+bot);
 if(top>0)p.fill(0,-top,W,top+15,p.vert(-top,top+15,'rgba(13,12,25,.7)','rgba(13,12,25,.17)','rgba(13,12,25,0)'));
 if(bot>0)p.fill(0,H,W,bot,p.vert(H,bot,im===p.art.home?tone+'d9':'rgba(10,10,15,0)',im===p.art.home?tone+'f7':'rgba(10,10,15,.28)'));
 p.clip(0,0,W,H);
 c.lineJoin='round';c.lineCap='round';return f
}
module.exports={fit,base};
