const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {makeGame,R}=require('../src/controller');
const {fit}=require('../src/interface');
const {storage,blank}=require('../src/save');
async function artwork(){
  const [home,stall,food]=await Promise.all(['home.jpg','stall.jpg','food.png'].map(name=>loadImage(path.resolve(__dirname,'../assets/'+name))));
  return {home,stall,food};
}
function memory(data={}){
  return {data,get(k){return data[k]},set(k,v){data[k]=v}};
}
function env(images,opts={}){
  let tm=1000,id=0;
  const view=opts.view||{width:390,height:844,top:48,bottom:30};
  const canvas=createCanvas(view.width,view.height);
  const ctx=canvas.getContext('2d'),jobs=new Map(),soundEvents=[];
  const io=opts.io||memory();
  if(opts.level!=null){
    const save=blank();
    save.stars=save.stars.map((v,i)=>i<opts.level?3:v);save.current=opts.level;
    save.prefs.calm=!!opts.calm;
    storage(io,R).write(save);
  }
  const session=makeGame({ctx,view,now:()=>tm,request(cb){jobs.set(++id,cb);return id},cancel(i){jobs.delete(i)},storage:io,
    surface:opts.noCache?null:createCanvas,reward:opts.reward||{label:'解锁',play:()=>Promise.resolve(true)},
    sounds:{configure:()=>{},hide(){},show(){},destroy(){},play(name){soundEvents.push(name)}}},images);
  function frame(dt=450){tm+=dt;const batch=Array.from(jobs.values());jobs.clear();for(const f of batch)f(tm)}
  function settle(){
    let loops=30;
    while(session.snapshot().active&&loops-->0)frame(1250);
    assert(!session.snapshot().active,'animation not settled');
  }
  function tap(id,wait=true){
    const b=session.hitList().find(x=>x.id===id);assert(b,'not on screen '+id+' '+session.status());
    const f=fit(view,session.snapshot().mode);
    const x=f.x+(b.x+b.w/2)*f.sx,y=f.y+(b.y+b.h/2)*f.sy;
    assert(x>=0&&x<=view.width&&y>=0&&y<=view.height,'outside touch');
    session.down(x,y,11);session.up(x,y,11);if(wait)settle();
  }
  function shoot(name){if(name)fs.writeFileSync(name,canvas.toBuffer('image/png'))}
  function start(){
    tap('start');
    if(session.snapshot().modal==='lesson')tap('resume');
    settle();
  }
  return {session,canvas,view,io,tap,frame,start,settle,shoot,soundEvents};
}
module.exports={artwork,env,memory};
