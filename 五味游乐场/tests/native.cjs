'use strict';
// Exercise the actual packed runtimes via public touch handlers. Dependencies
// below are the host substitutes only. The game receives no test backdoor.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas,Image}=require('@napi-rs/canvas'),{fit}=require('../src/core/layout'),{plan}=require('./routes.cjs');
const ids=require('../tools/catalog.cjs').map(g=>g.id);
function boot(id,target,width,height,store={}){
 const root='project/'+id+'/'+target,mp=target==='miniprogram';
 const paths=[],sounds=[],errors=[],hooks={},loaded=[],frames=new Map();
 let tm=1000,screen,idx=0,decl,pg,resolve;
 const ready=new Promise(ok=>resolve=ok);
 const read=f=>fs.readFileSync(root+'/'+f,'utf8');
 function image(){
  const img=new Image(),key=Object.getOwnPropertyDescriptor(Image.prototype,'src');
  Object.defineProperty(img,'src',{set(v){const f=path.join(root,v);assert(fs.existsSync(f),f);paths.push(v);key.set.call(img,fs.readFileSync(f))}});
  return img;
 }
 function canvas(){screen=createCanvas(width,height);screen.requestAnimationFrame=raf;screen.cancelAnimationFrame=ca;screen.createImage=image;return screen}
 function raf(cb){frames.set(++idx,cb);return idx}
 function ca(k){frames.delete(k)}
 const wx={
  getStorageSync:k=>store[k],setStorageSync:(k,v)=>{assert(k.startsWith('wu.arcade.'+id+'.'));store[k]=v},
  getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:1,statusBarHeight:30,safeArea:{left:0,right:width,bottom:height-20,top:35}}),
  getMenuButtonBoundingClientRect:()=>({top:34,bottom:65,right:width-10,left:width-90}),
  createInnerAudioContext(){return {paused:true,loop:false,onError(){},pause(){this.paused=true},stop(){this.paused=true},
    play(){const f=path.join(root,this.src);assert(fs.existsSync(f),f);this.paused=false;sounds.push(this.src)},destroy(){this.paused=true}}}
 };
 if(mp)wx.createSelectorQuery=()=>({
   in(page){assert.equal(page,pg);return this},select(sel){assert(read('pages/play/index.wxml').includes('id="'+sel.substring(1)+'"'));return this},
   fields(opt){assert(opt.node&&opt.size);return this},exec(cb){cb([{node:canvas(),width,height}])}});
 else{
  wx.createImage=image;wx.createCanvas=canvas;
  for(let k of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize']){
   wx['on'+k]=f=>{hooks[k]=f};wx['off'+k]=f=>{if(hooks[k]===f)delete hooks[k]}
  }
 }
 class FakeTime extends Date{static now(){return tm}}
 const world=vm.createContext({wx,Date:FakeTime,setTimeout,clearTimeout,requestAnimationFrame:raf,cancelAnimationFrame:ca,
  console:{info(msg){loaded.push(msg);resolve()},error(e){errors.push(String(e));resolve()}},
  Page(v){pg=v;pg.setData=()=>{}},App(v){decl=v}});
 function load(x){
  const mod={exports:{}};
  assert(!x.startsWith('..'));vm.runInContext('(function(exports,module,require){'+read(x)+'\n})',world,{filename:x})(mod.exports,mod,t=>load(path.join(path.dirname(x),t)));return mod.exports
 }
 if(mp){
  load('app.js');assert(decl);const first=JSON.parse(read('app.json')).pages[0];load(first+'.js');pg.onShow();pg.onReady();
  for(const tag of read(first+'.wxml').matchAll(/catchtouch\w+="(\w+)"/g))assert.equal(typeof pg[tag[1]],'function')
 }else load('game.js');
 function advance(ms,step=90){
  const until=tm+ms;
  while(tm<until){
   tm=Math.min(tm+step,until);
   const old=[...frames.values()];frames.clear();assert(old.length<=1,'stacked animation loops');for(let cb of old)cb(tm);
  }
 }
 const f=fit({width,height,top:68,bottom:20});
 function touch(what,x,y,k=1){
  const px=f.x+f.sx*x,py=f.y+f.sy*y;
  const ev={changedTouches:[mp?{clientX:px,clientY:py,identifier:k}:{x:px,y:py,identifier:k}]};
  ev.touches=what==='start'||what==='move'?ev.changedTouches:[];
  if(mp)pg[what](ev);else hooks['Touch'+what.charAt(0).toUpperCase()+what.slice(1)](ev);
 }
 function tap(x,y){touch('start',x,y);touch('end',x,y)}
 function record(){
  const list=Object.keys(store).map(k=>JSON.parse(store[k])).sort((a,b)=>b.seq-a.seq);
  return list.length?JSON.parse(list[0].payload):null
 }
 const hide=()=>mp?pg.onHide():hooks.Hide(),show=()=>mp?pg.onShow():hooks.Show();
 return {advance,tap,record,touch,ready,paths,sounds,errors,loaded,hide,show,store,resize:()=>mp?pg.onResize({size:{windowWidth:width,windowHeight:height}}):hooks.WindowResize(),
  stop(){if(mp)pg.onUnload();else hooks.Hide();assert.equal(frames.size,0)},
  screen:()=>screen}
}
async function wait(o){
 let timer;
 try{await Promise.race([o.ready,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('wx launch')),6500)})])}
 finally{clearTimeout(timer)}
 assert.deepEqual(o.errors,[]);assert.equal(o.paths.length,3);assert(o.loaded[0].includes('已就绪'))
}
async function check(id,type,w,h,complete){
 let o=boot(id,type,w,h);await wait(o);
 o.touch('start',215,680);o.touch('cancel',215,680);assert.equal(o.record(),null);
 o.tap(216,682);o.advance(120);assert(o.record().runs[0]);
 o.tap(396,38);assert.equal(o.record().muted,true);o.tap(396,38);assert.equal(o.record().muted,false);
 o.hide();o.show();o.resize();o.tap(216,329);o.advance(120);assert(o.record().runs[0]);
 if(complete){
  const moves=plan(id,0);
  for(let t of moves){
   if(t.kind==='drag'){o.touch('start',...t.src);o.touch('move',...t.dst);o.touch('end',...t.dst);o.advance(260)}
   else if(t.kind==='down'||t.kind==='up'){
     o.advance(1000*t.dt/120,1000/60);o.touch(t.kind==='down'?'start':'end',216,805)
   }else if(t.kind==='fire'||t.kind==='tap'){
     o.tap(...t.pos);o.advance(id==='sea'?6100:id==='jelly'?2100:540)
   }else throw Error('fixture needs command '+t.kind)
  }
  o.advance(1800);
  assert.equal(o.record().stars[0],3,id+' native win '+type+' '+JSON.stringify(o.record()).slice(0,200));
  assert(!o.record().runs[0]);assert.equal(o.record().current,1);
  const store=o.store;o.stop();o=boot(id,type,w,h,store);await wait(o);o.tap(216,685);o.advance(180);
  assert(o.record().runs[1]);assert.equal(o.record().stars[0],3)
 }
 assert.equal(o.errors.length,0);assert(o.sounds.length>0);
 if(complete)fs.writeFileSync('artifacts/screens/'+id+'-'+type+'-02.png',o.screen().toBuffer('image/png'));
 o.stop();return {id,type,w,h,clearAndRestore:complete,errors:o.errors.length}
}
async function run(){
 const result=[];
 for(const {id} of require('../tools/catalog.cjs'))for(const type of ['miniprogram','minigame']){
   for(const [w,h]of [[320,568],[390,844],[430,932]]){
    result.push(await check(id,type,w,h,w===390));
   }
 }
 return result
}
module.exports={run,boot,check,wait};
if(require.main===module)run().then(r=>console.log('wx adapters',r.length)).catch(err=>{console.error(err);process.exitCode=1})
