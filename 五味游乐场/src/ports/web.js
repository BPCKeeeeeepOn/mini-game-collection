'use strict';
const G=require('@game'),{createApp}=require('../core/app'),{audio}=require('../core/sound');
const files=__MEDIA__;
const el=document.getElementById('stage'),canvas=document.getElementById('play'),ctx=canvas.getContext('2d'),note=document.getElementById('status'),again=document.getElementById('retry');
const read=src=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src});
let app=null,view,hidden=document.hidden;
const storage={get:k=>window.localStorage.getItem(k),set:(k,v)=>window.localStorage.setItem(k,v)};
function resize(){
 const r=canvas.getBoundingClientRect();
 const width=r.width,height=r.height;if(width<=0||height<=0)return;
 const ratio=Math.max(1,Math.min(3,window.devicePixelRatio||1,1450/width,2650/height));
 if(Math.abs((view?.width||0)-width)<.1&&Math.abs((view?.height||0)-height)<.1)return;
 view={width,height};
 canvas.width=Math.round(ratio*width);canvas.height=Math.round(ratio*height);
 ctx.scale(canvas.width/width,canvas.height/height);
 if(app)app.resize(view)
}
function state(s){
 canvas.setAttribute('aria-label',s.line);note.textContent=s.line;
 canvas.setAttribute('data-scene',s.scene);canvas.setAttribute('data-level',String(s.level))
}
async function launch(){
 if(app)return;
 again.hidden=true;
 try{
   const [home,stage,atlas]=await Promise.all([files.home,files.stage,files.atlas].map(read));
   el.style.setProperty('--back','url("'+files.home+'")');resize();
   if(!view){again.hidden=false;return}
   app=createApp(G,{home,stage,atlas,frames:files.frames},{ctx,view,storage,status:state,audio:audio(()=>new Audio(),files.sound),
    now:()=>performance.now(),request:f=>requestAnimationFrame(f),cancel:k=>cancelAnimationFrame(k)});
   if(hidden)app.hide()
 }catch(e){console.error(e);again.hidden=false;note.textContent='未能载入游戏'}
}
function dispatch(name,e){
 if(!app||e.isPrimary===false)return;
 const r=canvas.getBoundingClientRect();
 const x=e.clientX-r.left,y=e.clientY-r.top;
 if(name==='down'){
  if(e.button!==0)return;
  try{canvas.setPointerCapture(e.pointerId)}catch(_){}
 }
 app[name](x,y,e.pointerId);
}
for(const name of ['down','move','up'])canvas.addEventListener('pointer'+name,e=>dispatch(name,e));
canvas.addEventListener('pointercancel',e=>{if(e.isPrimary!==false)app?.cancel()});
canvas.addEventListener('lostpointercapture',e=>{if(e.buttons)app?.cancel()});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
const controls=['ArrowUp','ArrowLeft','ArrowRight',' ','Escape','Enter','p','r','z'];
for(const kind of ['keydown','keyup'])window.addEventListener(kind,e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||!controls.includes(e.key))return;
  e.preventDefault();app?.key(e.key,kind==='keydown',e.repeat)
});
function visibility(v){hidden=v;v?app?.hide():app?.show()}
document.addEventListener('visibilitychange',()=>visibility(document.hidden));
window.addEventListener('pagehide',()=>visibility(true));
window.addEventListener('pageshow',()=>visibility(document.hidden));
window.addEventListener('blur',()=>{if(!hidden)app?.cancel()});
window.addEventListener('resize',resize);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(canvas);
again.addEventListener('click',launch);
launch();
