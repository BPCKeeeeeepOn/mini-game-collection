'use strict';
const path=require('path'),fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const {createCanvas,Image}=require('@napi-rs/canvas');
const {fit}=require('../src/interface');
const base=path.join(__dirname,'../project');
function context(kind,w,h,storage={}){
  const isApp=kind==='miniprogram',root=path.join(base,kind),images=[],audio=[],logs=[],errors=[],hooks={},pending=new Map();
  let elapsed=350,counter=0,app,page,resolveBoot,screen,mode='home';
  const ready=new Promise(resolve=>{resolveBoot=resolve});
  const load=f=>fs.readFileSync(path.join(root,f),'utf8');
  function sprite(){
    const img=new Image(),real=Object.getOwnPropertyDescriptor(Image.prototype,'src');
    Object.defineProperty(img,'src',{get(){return real.get.call(img)},set(v){
      const file=path.join(root,v);
      images.push(v);
      assert(fs.existsSync(file),'Missing asset '+file);
      real.set.call(img,fs.readFileSync(file));
    }});
    return img;
  }
  function makeCanvas(width=w,height=h){
    const view=createCanvas(width,height);
    view.createImage=sprite;
    if(isApp){view.requestAnimationFrame=raf;view.cancelAnimationFrame=cancel}
    if(!screen)screen=view;
    return view;
  }
  function raf(f){pending.set(++counter,f);return counter}
  function cancel(i){pending.delete(i)}
  function step(dt=1240){elapsed+=dt;const frames=Array.from(pending.values());pending.clear();frames.forEach(cb=>cb(elapsed))}
  const info={windowWidth:w,windowHeight:h,pixelRatio:2,statusBarHeight:25,safeArea:{top:25,left:0,bottom:h-21,right:w}};
  const wx={
    getWindowInfo:()=>info,getMenuButtonBoundingClientRect:()=>({top:31,bottom:64,left:w-86,right:w-6}),
    setStorageSync:(k,v)=>{storage[k]=v},getStorageSync:k=>storage[k],
    createInnerAudioContext(){
      let target={play(){assert(fs.existsSync(path.join(root,this.src)));audio.push(this.src);this.paused=false},pause(){this.paused=true},stop(){this.paused=true},destroy(){},seek(){}};
      return target;
    }
  };
  if(isApp){
    wx.createSelectorQuery=()=>({
      in(p){assert.equal(p,page);return this},
      select(sel){assert(load('pages/stall/index.wxml').includes('id="'+sel.slice(1)+'"'));return this},
      fields(obj){assert(obj.node&&obj.size);return this},
      exec(cb){cb([{node:makeCanvas(),width:w,height:h}])}
    });
    wx.createOffscreenCanvas=opts=>{assert.equal(opts.type,'2d');return makeCanvas(opts.width,opts.height)};
  }else{
    wx.createCanvas=()=>makeCanvas();wx.createImage=sprite;
    for(const key of ['TouchStart','TouchCancel','TouchEnd','Hide','Show','WindowResize']){
      wx['on'+key]=v=>{hooks[key]=v};wx['off'+key]=()=>{delete hooks[key]};
    }
  }
  const config=JSON.parse(load('project.config.json'));assert.equal(config.compileType,isApp?'miniprogram':'game');
  class FakeDate extends Date {static now(){return elapsed}}
  const env=vm.createContext({wx,Date:FakeDate,setTimeout,clearTimeout,requestAnimationFrame:raf,cancelAnimationFrame:cancel,
    console:{info(...args){logs.push(...args);resolveBoot()},error(...args){errors.push(...args);resolveBoot()}},
    App(o){app=o},Page(o){page=o;page.setData=v=>Object.assign(page.data,v)}
  });
  function run(file){
    assert(!file.startsWith('..'));const module={exports:{}};
    const fn=vm.runInContext('(function(module,require,exports){'+load(file)+'\n})',env,{filename:file});
    fn(module,spec=>run(path.join(path.dirname(file),spec)),module.exports);return module.exports;
  }
  if(isApp){
    run('app.js');assert(app);
    const first=JSON.parse(load('app.json')).pages[0];run(first+'.js');
    page.onShow();page.onReady();
    for(const m of load(first+'.wxml').matchAll(/catchtouch\w+="(\w+)"/g))assert.equal(typeof page[m[1]],'function');
  }else run('game.js');
  function act(event,x,y,identifier=7){
    const f=fit({width:w,height:h,top:67,bottom:21},mode);
    const xx=x*f.sx+f.x,yy=y*f.sy+f.y;
    const ev={changedTouches:[isApp?{x:xx,y:yy,identifier}:{clientX:xx,clientY:yy,identifier}]};
    ev.touches=event==='press'?ev.changedTouches:[];
    if(isApp)page[event](ev);else hooks[{press:'TouchStart',release:'TouchEnd',cancel:'TouchCancel'}[event]](ev);
  }
  function tap(x,y){act('press',x,y);act('release',x,y);step();for(let i=0;i<5&&pending.size;i++)step()}
  function record(){
    const data=Object.values(storage).map(v=>JSON.parse(v)).sort((a,b)=>b.revision-a.revision);
    return data[0]&&JSON.parse(data[0].json);
  }
  return {ready,load,images,logs,audio,errors,tap,record,act,step,storage,screen,info,setMode(v){mode=v},
    hide:()=>isApp?page.onHide():hooks.Hide(),show:()=>isApp?page.onShow():hooks.Show(),
    resize:()=>isApp?page.onResize({size:{windowWidth:w,windowHeight:h}}):hooks.WindowResize(),
    stop:()=>{if(isApp)page.onUnload();else hooks.Hide();pending.clear()}};
}
async function probe(kind,w,h){
  const o=context(kind,w,h);
  let timer;
  await Promise.race([o.ready,new Promise((_,err)=>{timer=setTimeout(()=>err(Error('bootstrap timeout '+kind)),6000)})]);clearTimeout(timer);
  assert.equal(o.errors.length,0,o.errors.join(', '));assert.equal(o.images.length,3);
  assert.equal(o.screen.width,w*2);assert.equal(o.screen.height,h*2);
  o.step();
  o.act('press',241,1650,90); // a window switch swallowed this release
  o.tap(471,1420);
  o.setMode('play');
  assert(o.record().runs[0],kind+' start');
  o.act('press',88,1670);o.act('cancel',88,1670);o.act('release',88,1670);o.step();
  assert.equal(o.record().runs[0].moves.length,0);
  const R=require('../src/controller').R,F=require('../src/flow'),s=R.fresh(),L=R.levels[0];
  const plate=F.first(L)[0];
  const food=(u,v)=>[plate.x+(u*Math.cos(plate.a)-v*Math.sin(plate.a))*plate.r,F.lip+(plate.y+(u*Math.sin(plate.a)+v*Math.cos(plate.a))*plate.r)*F.ky-4];
  o.tap(...food(-.454,-.07));
  assert.deepEqual(o.record().runs[0].moves,[0]);
  const [x,y]=food(.46,.085);o.act('press',x,y);o.act('release',x,y);o.step(55);
  o.hide();o.show();o.resize();o.step();
  assert.deepEqual(o.record().runs[0].moves,[0,1]);
  o.tap(570,515);await new Promise(r=>setImmediate(r));o.step();
  assert.deepEqual(o.record().runs[0].moves,[0,1,-3]);
  o.tap(155,1970);
  assert.deepEqual(o.record().runs[0].moves,[0,-3]);
  assert(o.audio.length>0);
  o.tap(80,fit({width:w,height:h,top:67,bottom:21},'play').trim?201:80);o.tap(308,1380);o.setMode('settings');o.step();
  o.tap(664,648);assert.equal(o.record().prefs.sound,false);
  o.stop();assert.equal(o.errors.length,0);
  return {kind,size:w+'x'+h,images:o.images.length,touch:true,resume:true,resize:true,unlock:true,undo:true,audioSources:o.audio.length};
}
async function challenge(kind,n){
  const {R}=require('../src/controller'),{blank,storage}=require('../src/save');
  const saved=blank(),bag={};
  saved.version=1;saved.current=n;saved.stars.fill(3,0,n);
  saved.runs[n]={moves:[0,1,3],usedHint:true,undone:true};
  storage({get:k=>bag[k],set:(k,v)=>bag[k]=v},R).write(saved);
  const o=context(kind,390,844,bag);
  let timer;
  try{await Promise.race([o.ready,new Promise((_,err)=>{timer=setTimeout(()=>err(Error('challenge timeout')),6000)})])}
  finally{clearTimeout(timer)}
  assert.equal(o.errors.length,0);o.step();o.tap(471,1420);o.setMode('play');
  assert.deepEqual(o.record().runs[n].moves,[]);
  assert.equal(o.record().version,6);
  if(R.levels[n].teach&&R.levels[n].teach!=='tap')o.tap(470,1250);
  const art=require('../src/paint')(null,R,null,{width:1254},null,'');
  let s=R.fresh(n);
  let plan=R.solve(s,1100).plan;
  if(n===5){
    const sample=require('../web/refill'),path=sample.moves.concat(sample.focus,27,28);
    const after=R.replay(n,path);
    assert.deepEqual(after.history,path);
    assert.equal(R.made(after.s),5);
    plan=path.concat(R.solve(after.s,1100).plan);
  }
  if(n===6){
    const demo=require('../web/pocket'),moves=demo.moves.concat(demo.focus,19,20);
    const after=R.replay(n,moves);
    assert.deepEqual(after.history,moves);assert.equal(R.made(after.s),1);
    assert.equal(R.count(after.s,1),1);
    plan=moves.concat(R.solve(after.s,1100).plan);
  }
  assert(plan);
  for(const [i,id] of plan.entries()){
    if(i===0){
      const before=o.screen.toBuffer('image/png');
      o.tap(352,1970);
      assert(!before.equals(o.screen.toBuffer('image/png')),'order sheet did not open');
      o.tap(470,1591);assert(before.equals(o.screen.toBuffer('image/png')),'order sheet did not close');
    }
    const slot=s.saucers.indexOf(id);
    const p=slot<0?art.position(R.levels[n].pieces[id],s):art.rest(slot);
    o.tap(p.x,p.y);
    s=R.pick(s,id).n;
    if(s.status!=='won')assert.deepEqual(o.record().runs[n].moves,plan.slice(0,i+1));
  }
  const result=o.record();assert.equal(s.status,'won');assert.equal(result.current,n+1);
  assert.deepEqual(result.stars.slice(0,n+1),Array(n+1).fill(3));
  assert.equal(o.errors.length,0);o.stop();
  return {kind,level:n+1,taps:plan.length,parks:s.parked,migrated:true,orders:true,stars:result.stars[n]};
}
async function run(){
  const results=[];
  for(const kind of ['miniprogram','minigame']){
    for(const [w,h] of [[320,568],[390,844],[430,932]])results.push(await probe(kind,w,h));
    for(const level of [2,6,7,8])results.push(await challenge(kind,level-1));
    results.push(await restoredWing(kind),await restoredTray(kind));
    for(const n of [5,6])results.push(await restoredGravity(kind,n));
  }
  return results;
}
async function restoredGravity(kind,n){
  const {R}=require('../src/controller'),{blank,storage}=require('../src/save');
  const moves=n===5?[1,0,5,6]:[0,1,7,8],id=n===5?20:17;
  const record=blank(),bag={};
  record.version=5;record.current=n;record.stars.fill(3,0,n);record.seen=['lid','pair'];
  record.runs[n]={moves,board:R.levels[n].board};
  storage({get:k=>bag[k],set:(k,v)=>bag[k]=v},R).write(record);
  const o=context(kind,390,844,bag);
  let timer;
  try{await Promise.race([o.ready,new Promise((_,err)=>{timer=setTimeout(()=>err(Error('gravity resume timeout')),6000)})])}
  finally{clearTimeout(timer)}
  o.step();o.tap(471,1420);o.setMode('play');
  const run=o.record().runs[n];
  assert.equal(o.record().version,6);assert.equal(run.oldGravityLength,moves.length);
  assert.deepEqual(run.moves,moves);
  const s=R.replay(n,moves,0,0,0,moves.length).s;
  assert.equal(s.next,n===5?9:8);
  const art=require('../src/paint')(null,R,null,{width:1254},null,'');
  const pos=art.position(R.levels[n].pieces[id],s);
  o.tap(pos.x,pos.y);assert.deepEqual(o.record().runs[n].moves,moves.concat(id));
  o.tap(130,1970);assert.deepEqual(o.record().runs[n].moves,moves);
  assert.equal(o.errors.length,0);o.stop();
  return {kind,level:n+1,restoredVersion:5,gravity:true,newPlateTap:true,undo:true};
}
async function restoredWing(kind){
  const {R}=require('../src/controller'),{blank,storage}=require('../src/save');
  const sample=require('../web/swap'),n=sample.stage-1;
  const log=[4,12,11,13,0,1,2,3,20,0,2,21,14,18,22,7,8,19,23,27,3,5,6,1,19,24,28,23,26,sample.focus],record=blank(),bag={};
  record.version=2;record.current=n;record.stars.fill(3,0,n);
  record.runs[n]={moves:log.slice(),board:R.levels[n].board,usedHint:false,undone:false};
  storage({get:k=>bag[k],set:(k,v)=>bag[k]=v},R).write(record);
  const o=context(kind,390,844,bag);
  let timer;
  try{await Promise.race([o.ready,new Promise((_,err)=>{timer=setTimeout(()=>err(Error('resume timeout')),6000)})])}
  finally{clearTimeout(timer)}
  o.step();o.tap(471,1420);o.setMode('play');
  assert.equal(o.record().version,6);
  assert.deepEqual(o.record().runs[n].moves,log);
  const art=require('../src/paint')(null,R,null,{width:1254},null,'');
  let s=R.replay(n,log,log.length,log.length,log.length).s;
  for(const id of [25,16,17,9,10,15]){
    const p=art.position(R.levels[n].pieces[id],s);
    o.tap(p.x,p.y);s=R.pick(s,id).n;log.push(id);
    if(s.status!=='won')assert.deepEqual(o.record().runs[n].moves,log);
  }
  assert.equal(o.record().current,6);assert.equal(o.record().stars[n],3);
  assert.equal(o.errors.length,0);o.stop();
  return {kind,level:6,restoredVersion:2,pepperFirst:true,stars:3};
}
async function restoredTray(kind){
  const {R}=require('../src/controller'),{blank,storage}=require('../src/save');
  const tray=require('../web/tray'),n=tray.stage-1,record=blank(),bag={};
  record.version=4;record.current=n;record.stars.fill(3,0,n);
  record.runs[n]={moves:tray.moves.slice(),oldFeedLength:tray.oldFeedLength,
    board:R.levels[n].board,usedHint:false,undone:false};
  storage({get:k=>bag[k],set:(k,v)=>bag[k]=v},R).write(record);
  const o=context(kind,390,844,bag);
  let timer;
  try{await Promise.race([o.ready,new Promise((_,err)=>{timer=setTimeout(()=>err(Error('tray resume timeout')),6000)})])}
  finally{clearTimeout(timer)}
  o.step();o.tap(471,1420);o.setMode('play');
  const art=require('../src/paint')(null,R,null,{width:1254},null,'');
  const load=()=>{
    const log=o.record().runs[n];assert.equal(log.manualTrayLength,tray.moves.length);
    return R.replay(n,log.moves,log.legacyLength,log.oldFeedLength,log.manualTrayLength,log.oldGravityLength).s;
  };
  const corn=load();assert.deepEqual(corn.fill,[10,11,0,0]);assert.equal(o.record().version,6);
  const dest=art.position(R.levels[n].pieces[19],corn);o.tap(dest.x,dest.y);
  const wings=load();assert.deepEqual(wings.fill,[10,14,0,0]);
  assert.equal(wings.saucers.filter(v=>v!==null).length,0);
  assert.deepEqual(o.record().runs[n].moves,tray.moves.concat(19));
  o.tap(130,1970);assert.deepEqual(load(),corn);
  assert.equal(o.errors.length,0);o.stop();
  return {kind,level:6,restoredVersion:4,manualTaps:1,automatic:3,undo:true};
}
module.exports=run;
if(require.main===module)run().then(console.log).catch(e=>{console.error(e);process.exitCode=1});
