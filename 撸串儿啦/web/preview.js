'use strict';
const {makeGame}=require('../src/controller');
const {createAudio}=require('../src/audio');
const {createReward}=require('../src/reward');
const root=document.getElementById('luchuan-campaign');
const canvas=root.querySelector('canvas'),context=canvas.getContext('2d'),message=root.querySelector('[role=status]');
const data=__ASSET_MANIFEST__;
const shortcuts=Array.from(root.querySelectorAll('[data-quick]'));
const refill=require('./refill');
const swap=require('./swap');
const pocket=require('./pocket');
const tray=require('./tray');
const {left,right}=require('./gravity');
const examples=new Map([['left',left],['right',right],['tray',tray],['pocket',pocket],['swap',swap],[6,refill]]);
const query=__REVIEW__?new URLSearchParams(window.location.search):null;
const practice=key=>examples.get(key)||{stage:key};
let review=null;
if(query){
  review={stage:Number(query.get('stage'))};
  if(query.get('gravity')==='1')review=review.stage===7?right:left;
  else if(query.get('tray')==='1')review=tray;
  else if(query.get('drop')==='1')review=review.stage===7?pocket:refill;
  else if(query.get('swap')==='1')review=swap;
}
function selection(){
  for(const [key,sample] of examples)if(review===sample)return key;
  return review?.stage||0;
}
const image=k=>new Promise((resolve,reject)=>{
  const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('图像读取失败'));img.src=data[k];
});
const cache={};
const inline=!!window.openai;
let protocol=inline;
const applyRemote=obj=>{
  const remote=obj?.privateContent;
  if(remote?.game!=='skewers-30-v1'||typeof remote.slots!=='object'||!remote.slots)return;
  for(const [k,v] of Object.entries(remote.slots)){
    if(!/^luchuan\.campaign\.[01]$/.test(k)||typeof v!=='string'||v.length>=14000)continue;
    try{
      const incoming=JSON.parse(v),old=cache[k]&&JSON.parse(cache[k]);
      if(Number.isSafeInteger(incoming.revision)&&(!old||old.revision<=incoming.revision))cache[k]=v;
    }catch(_){}
  }
};
applyRemote(window.openai?.widgetState);
const quick=obj=>!shortcuts.length?0:!obj?.privateContent?'left':
  shortcuts.some(b=>b.dataset.quick===String(obj.privateContent.quick))?obj.privateContent.quick:0;
const initial=quick(window.openai?.widgetState);
if(initial)review=practice(initial);
function publish(modelContent){
  const keys=Object.keys(cache).sort((a,b)=>JSON.parse(cache[b]).revision-JSON.parse(cache[a]).revision);
  const slots={};let size=0;
  for(const k of keys){size+=JSON.stringify(cache[k]).length;if(size<15000)slots[k]=cache[k]}
  window.openai?.setWidgetState?.({modelContent,privateContent:{game:'skewers-30-v1',slots,quick:selection()}})?.catch(()=>{});
}
const storage={
  get(k){if(review)return '';if(protocol)return cache[k]||'';try{return window.localStorage.getItem(k)||cache[k]||''}catch(e){return cache[k]||''}},
  set(k,v){cache[k]=v;if(!protocol){try{window.localStorage.setItem(k,v)}catch(_){}}}
};
let view,game=null;
function resize(){
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const ratio=Math.max(1,Math.min(3,devicePixelRatio||1,1430/rect.width,2650/rect.height));
  if(view&&Math.abs(rect.width-view.width)<.1&&Math.abs(rect.height-view.height)<.1)return;
  view={width:rect.width,height:rect.height,top:0,bottom:0};
  canvas.width=Math.round(rect.width*ratio);canvas.height=Math.round(rect.height*ratio);
  context.scale(canvas.width/rect.width,canvas.height/rect.height);
  if(game)game.resize(view);
}
const physicsClock=()=>performance.now();
const retry=root.querySelector('.launch-error');
let assets,bootId=0;
function boot(){
  const generation=++bootId;
  for(const b of shortcuts)b.setAttribute('aria-pressed',String(b.dataset.quick===String(selection())));
  retry.hidden=true;resize();
  if(!assets)assets=Promise.all(['home','stall','food'].map(image));
  assets.then(([home,stall,food])=>{
    if(generation!==bootId)return;
    const soundFactory=()=>{
      const a=new Audio();a.preload='auto';a.stop=()=>{a.pause();a.currentTime=0};return a;
    };
    const surface=(w,h)=>{const node=document.createElement('canvas');node.width=w;node.height=h;return node};
    game=makeGame({ctx:context,view,surface,review,now:physicsClock,request:f=>requestAnimationFrame(f),cancel:id=>cancelAnimationFrame(id),
      status:t=>{if(message.textContent!==t)message.textContent=t;canvas.setAttribute('aria-label',t)},
      sounds:createAudio(soundFactory,name=>data[name]),storage,reward:createReward(null),
      changed:publish
    },{home,stall,food});
  }).catch(err=>{if(generation!==bootId)return;assets=null;console.error(err);retry.hidden=false});
}
function switchGame(stage){
  if(game)game.destroy();
  game=null;review=stage?practice(stage):null;boot();
}
for(const b of shortcuts)b.addEventListener('click',()=>{
  const stage=examples.has(b.dataset.quick)?b.dataset.quick:Number(b.dataset.quick);
  if(!examples.has(stage)&&stage===selection())return;
  switchGame(stage);
  publish({title:'撸串儿啦',view:stage?'practice':'home',practiceLevel:review?.stage||null});
});
function send(type,e){
  if(!game||!e.isPrimary&&e.isPrimary!==undefined)return;
  const r=canvas.getBoundingClientRect();
  game[type](e.clientX-r.left,e.clientY-r.top,e.pointerId);
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(canvas.setPointerCapture)try{canvas.setPointerCapture(e.pointerId)}catch(_){}
  send('down',e);
});
canvas.addEventListener('pointerup',e=>send('up',e));
canvas.addEventListener('pointercancel',()=>game&&game.cancel());
window.addEventListener('blur',()=>game&&game.cancel());
canvas.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('visibilitychange',()=>{if(game)document.hidden?game.hide():game.show()});
window.addEventListener('pagehide',()=>game&&game.hide());
window.addEventListener('pageshow',()=>game&&game.show());
window.addEventListener('openai:set_globals',e=>{
  const state=e.detail?.globals?.widgetState;if(!state)return;
  const before=JSON.stringify(cache);applyRemote(state);protocol=true;
  if(shortcuts.length&&(!game||game.snapshot().mode==='home')&&quick(state)!==selection()){
    switchGame(quick(state));
  }else if(game&&!review&&before!==JSON.stringify(cache)&&game.snapshot().mode==='home'){
    switchGame(0);
  }
});
window.addEventListener('resize',resize);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(root);
retry.addEventListener('click',boot);
boot();
