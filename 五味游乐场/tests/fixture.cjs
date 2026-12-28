'use strict';
const fs=require('fs'),assert=require('node:assert/strict');
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas');
const {createApp}=require('../src/core/app');
const {fit}=require('../src/core/layout');
const cache={};
if(fs.existsSync('/System/Library/Fonts/Hiragino Sans GB.ttc'))GlobalFonts.registerFromPath('/System/Library/Fonts/Hiragino Sans GB.ttc','PingFang SC');
const game=id=>require('../src/games/'+id);
function memory(){const data={};return {data,get:k=>data[k],set:(k,v)=>{data[k]=v}}}
function art(id){
 if(!cache[id])cache[id]=(async()=>{
  const root='./assets/'+id+'/';
  const [home,stage,atlas]=await Promise.all(['home.jpg','stage.jpg','atlas.png'].map(s=>loadImage(root+s)));
  return {home,stage,atlas,frames:JSON.parse(fs.readFileSync(root+'frames.json'))}
 })();
 return cache[id]
}
function rig(G,images,options={}){
 let view=options.view||{width:432,height:864},time=1000;
 const canvas=createCanvas(view.width,view.height),ctx=canvas.getContext('2d'),storage=options.storage||memory();
 const events=[],audio={start(){},set(){},hide(){},close(){},fx:(id)=>events.push(id)};
 const app=createApp(G,images,{view,ctx,storage,audio,now:()=>time});
 const snap=()=>app.snapshot();
 const pt=(x,y)=>{const f=fit(view);return [f.x+x*f.sx,f.y+y*f.sy]};
 const down=(x,y)=>app.down(...pt(x,y)),up=(x,y)=>app.up(...pt(x,y)),move=(x,y)=>app.move(...pt(x,y));
 function step(seconds=.3,redraw=true,hz=60){
  const n=Math.ceil(seconds*hz);for(let k=0;k<n;k++){time+=seconds*1000/n;app.step(seconds/n,false)}
  if(redraw)app.render()
 }
 function touch(x,y){down(x,y);up(x,y)}
 function btn(name){
  const b=snap().buttons.find(b=>b.id===name);
  assert(b,'Button missing '+name+' '+snap().status.line);
  touch(b.x+b.w/2,b.y+b.h/2);
 }
 function drag(x,y,u,v){down(x,y);move(u,v);up(u,v)}
 function shot(tag){
   app.render();fs.mkdirSync('artifacts/screens',{recursive:true});
   fs.writeFileSync('artifacts/screens/'+G.meta.id+'-'+tag+'.png',canvas.toBuffer('image/png'));
 }
 return {canvas,storage,events,view,app,down,up,move,drag,touch,step,snap,btn,shot}
}
async function fixture(id,options){return rig(game(id),await art(id),options)}
module.exports={fixture,rig,art,memory,game};
