'use strict';
const {JSDOM}=require('jsdom');
const {createCanvas,Image}=require('@napi-rs/canvas');
const fs=require('fs'),assert=require('assert/strict');
const {fit}=require('../src/core/layout');
const catalog=require('../tools/catalog.cjs');
const {plan}=require('./routes.cjs');
const immediate=()=>new Promise(r=>setImmediate(r));
async function play(text,item,width,height,full){
 const dom=new JSDOM(text,{url:'https://test.local/'+item.id+'.html',pretendToBeVisual:true});
 const w=dom.window,d=w.document,screen=d.querySelector('canvas');
 const surface=createCanvas(width,height),queue=new Map(),errors=[],sounds=[];
 const rect={left:0,top:0,width,height};let now=10,uid=0;
 screen.getContext=()=>surface.getContext('2d');
 screen.getBoundingClientRect=()=>rect;
 w.addEventListener('error',e=>errors.push(e.message));
 function Audio(){
  this.paused=true;
  this.play=()=>{assert(this.src.startsWith('data:audio/mpeg;base64,'));sounds.push(this.src.length);this.paused=false;return Promise.resolve()};
  this.pause=()=>{this.paused=true}
 }
 function Inline(){
  let image=new Image(),key=Object.getOwnPropertyDescriptor(Image.prototype,'src');
  Object.defineProperty(image,'src',{set(v){assert(v.startsWith('data:image/'));key.set.call(image,Buffer.from(v.split(',')[1],'base64'))}});return image
 }
 const code=d.querySelector('script').textContent;
 const fn=Function('window','document','Image','Audio','performance','requestAnimationFrame','cancelAnimationFrame','console',code);
 fn(w,d,Inline,Audio,{now:()=>now},f=>{queue.set(++uid,f);return uid},id=>queue.delete(id),{error:m=>errors.push(String(m)),warn(){},info(){},log(){}});
 let tries=0;
 while(!screen.dataset.scene&&tries++<180)await new Promise(r=>setTimeout(r,8));
 const state=()=>screen.dataset.scene;
 const label=()=>screen.getAttribute('aria-label');
 assert.deepEqual(errors,[]);assert.equal(state(),'home',label());assert(label().includes(item.title));
 function advance(ms,step=95){
  const until=now+ms;
  while(now<until){now=Math.min(until,now+step);const list=[...queue.values()];queue.clear();assert(list.length<2);for(let f of list)f(now)}
 }
 function input(name,x,y){
  const f=fit(rect);screen.dispatchEvent(new w.MouseEvent('pointer'+name,{clientX:f.x+f.sx*x,clientY:f.y+f.sy*y,bubbles:true,button:0}));
 }
 const tap=(x,y)=>{input('down',x,y);input('up',x,y)};
 tap(396,40);assert.equal(state(),'help');tap(216,651);assert.equal(state(),'home');
 tap(216,684);assert.equal(state(),'game');
 advance(100);assert(label().includes('第 1 关'));
 tap(36,38);assert.equal(state(),'pause');tap(216,329);assert.equal(state(),'game');
 const evt=new w.KeyboardEvent('keydown',{key:'p',repeat:true});w.dispatchEvent(evt);assert.equal(state(),'game');
 if(full){
   for(let t of plan(item.id,0)){
     if(t.kind==='up'||t.kind==='down'){advance(1000*t.dt/120,1000/60);input(t.kind,205,807)}
     else if(t.kind==='drag'){input('down',...t.src);input('move',...t.dst);input('up',...t.dst);advance(240)}
     else {tap(...t.pos);advance(t.kind==='fire'?7000:item.id==='jelly'?2600:440)}
   }
   advance(2300);assert.equal(state(),'won',label());tap(216,490);assert.equal(screen.dataset.level,'2');assert.equal(state(),'game');
   const saves=[];for(let j=0;j<w.localStorage.length;j++)saves.push(JSON.parse(w.localStorage.getItem(w.localStorage.key(j))));
   assert.equal(saves.length,2);
   const last=JSON.parse(saves.sort((a,b)=>b.seq-a.seq)[0].payload);assert.equal(last.stars[0],3);
 }
 w.dispatchEvent(new w.Event('pagehide'));advance(500);assert.equal(queue.size,0);
 w.dispatchEvent(new w.Event('pageshow'));assert.equal(state(),'pause');
 assert.deepEqual(errors,[]);assert(sounds.length>0);
 const sample=surface.getContext('2d').getImageData(0,0,width,height).data;
 assert(new Set(sample).size>100);assert(sample[3]===255);
 w.dispatchEvent(new w.Event('pagehide'));dom.window.close();
 return {id:item.id,width,height,full,errors,sounds:sounds.length}
}
async function hall(offline){
 const f=offline?'release/五味游乐场.html':'site/index.html';
 const dom=new JSDOM(fs.readFileSync(f,'utf8'),{url:'https://test.local/index.html',pretendToBeVisual:true,runScripts:'outside-only'});
 const w=dom.window,d=w.document,errors=[];w.addEventListener('error',e=>errors.push(e.message));
 w.eval(d.querySelector('script').textContent);
 const cards=[...d.querySelectorAll('.game')];assert.equal(cards.length,5);
 assert(cards.every(el=>el.querySelector('img').src.startsWith('data:image/jpeg;base64,')));
 for(let i=0;i<cards.length;i++){
   cards[i].click();
   for(let j=0;j<35&&!d.querySelector('iframe');j++)await new Promise(r=>setTimeout(r,4));
   const box=d.querySelector('iframe');assert(box);
   const item=catalog[i];
   assert.equal(box.title,item.title);
   if(offline){
     const doc=fs.readFileSync('site/'+item.id+'.html','utf8');assert(box.srcdoc===doc,'offline content differs '+item.id);
   }else assert.equal(box.getAttribute('src'),'./'+item.id+'.html');
   d.getElementById('return').click();await immediate();assert(!d.getElementById('lobby').hidden);
 }
 assert.deepEqual(errors,[]);dom.window.close();return {offline,entries:cards.length}
}
async function run(){
 const result=[];
 for(const item of catalog){
   const code=fs.readFileSync('site/'+item.id+'.html','utf8');
   for(const [w,h]of [[320,568],[390,844],[432,864]])result.push(await play(code,item,w,h,w===390));
 }
 const hubs=[await hall(false),await hall(true)];return {result,hubs};
}
module.exports={run,hall,play};
if(require.main===module)run().then(r=>console.log('web',r.result.length,r.hubs)).catch(e=>{console.error(String(e).slice(0,360));console.error(e.stack?.split('\n').slice(-5).join('\n'));process.exitCode=1});
