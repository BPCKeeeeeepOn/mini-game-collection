'use strict';
const G=require('@game'),{createApp}=require('../core/app'),{audio}=require('../core/sound');
function connect(wx,canvas,page=false,w,h){
 let app=null,view,disposed=false,hidden=false,failed=false,serial=0;
 const ctx=canvas.getContext('2d');
 const request=canvas.requestAnimationFrame?f=>canvas.requestAnimationFrame(f):
  typeof requestAnimationFrame!=='undefined'?f=>requestAnimationFrame(f):f=>setTimeout(f,17);
 const cancel=canvas.cancelAnimationFrame?k=>canvas.cancelAnimationFrame(k):
  typeof cancelAnimationFrame!=='undefined'?k=>cancelAnimationFrame(k):k=>clearTimeout(k);
 function size(width,height){
  const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync(),safe=info.safeArea||{};
  width=width||info.windowWidth;height=height||info.windowHeight;
  let capsule;try{capsule=wx.getMenuButtonBoundingClientRect()}catch(_){}
  const top=Math.max(safe.top||0,info.statusBarHeight||0,capsule&&capsule.bottom<height*.24?capsule.bottom+3:0);
  view={width,height,top,bottom:Math.max(0,height-(safe.bottom||height)),left:Math.max(0,safe.left||0),right:Math.max(0,width-(safe.right||width))};
  const dpr=Math.max(1,Math.min(3,info.pixelRatio||2,1440/width,2550/height));
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  ctx.scale(canvas.width/width,canvas.height/height);
  if(app)app.resize(view)
 }
 function load(name){
  return new Promise((resolve,reject)=>{
   const img=page?canvas.createImage():wx.createImage();let alt=false;
   const deadline=setTimeout(()=>reject(Error('资源加载超时')),18000);
   img.onload=()=>{clearTimeout(deadline);resolve(img)};
   img.onerror=()=>{if(!alt){alt=true;img.src=(page?'../../assets/':'/assets/')+name;return}
   clearTimeout(deadline);reject(Error('图片加载失败 '+name))};
   img.src=(page?'/assets/':'assets/')+name;
  })
 }
 function splash(s){
  ctx.fillStyle='#10244a';ctx.fillRect(0,0,view.width,view.height);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffebb4';ctx.font='bold 25px sans-serif';
  ctx.fillText(G.meta.title,view.width/2,view.height/2-25);
  ctx.font='15px sans-serif';ctx.fillText(s,view.width/2,view.height/2+22)
 }
 function boot(){
  const id=++serial;failed=false;splash('正在载入…');
  return Promise.all([load('home.jpg'),load('stage.jpg'),load('atlas.png')]).then(([home,stage,atlas])=>{
   if(disposed||id!==serial)return;
   const music={};for(const k of __SOUND__)music[k]=(page?'/assets/':'assets/')+'sound/'+k+'.mp3';
   app=createApp(G,{home,stage,atlas,frames:__FRAMES__},{ctx,view,request,cancel,now:()=>Date.now(),
    storage:{get:k=>wx.getStorageSync(k),set:(k,v)=>wx.setStorageSync(k,v)},audio:audio(()=>wx.createInnerAudioContext(),music)});
   if(hidden)app.hide();console.info(G.meta.title+' 画面已就绪');
  }).catch(err=>{if(disposed||id!==serial)return;failed=true;console.error(err);splash('载入中断，轻触重试')});
 }
 function touch(kind,e){
  if(disposed||hidden)return;
  if(failed&&kind==='up'){boot();return}
  if(!app)return;
  if(kind==='cancel'){app.cancel();return}
  const points=e.changedTouches?.length?e.changedTouches:e.touches||[];
  for(let i=0;i<points.length;i++){
   const t=points[i],x=t.clientX??t.x,y=t.clientY??t.y;
   if(Number.isFinite(x)&&Number.isFinite(y))app[kind](x,y,t.identifier??0)
  }
 }
 function hide(){hidden=true;app?.hide()}
 function show(){hidden=false;app?.show()}
 size(w,h);
 const hooks={TouchStart:e=>touch('down',e),TouchMove:e=>touch('move',e),TouchEnd:e=>touch('up',e),TouchCancel:e=>touch('cancel',e),
   Hide:hide,Show:show,WindowResize:()=>size()};
 if(!page)for(const k of Object.keys(hooks))wx['on'+k]?.(hooks[k]);
 function close(){
  disposed=true;serial++;app?.destroy();
  if(!page)for(const k of Object.keys(hooks))wx['off'+k]?.(hooks[k])
 }
 return {ready:boot(),touch,hide,show,size,close};
}
module.exports={connect};
