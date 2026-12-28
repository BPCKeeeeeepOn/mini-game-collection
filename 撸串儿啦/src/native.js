'use strict';
const {makeGame}=require('./controller');
const {createReward}=require('./reward');
const {createAudio}=require('./audio');
function windowInfo(wx){
  try{return wx.getWindowInfo()}catch(_){return wx.getSystemInfoSync()}
}
function measure(wx,width,height){
  const info=windowInfo(wx);
  let cap=null;
  try{cap=wx.getMenuButtonBoundingClientRect()}catch(_){}
  const w=width||info.windowWidth,h=height||info.windowHeight;
  const area=info.safeArea||{};
  const top=Math.max(area.top||0,info.statusBarHeight||0,cap&&cap.bottom>0&&cap.bottom<h*.23?cap.bottom+3:0);
  const bottom=area.bottom?Math.max(0,h-area.bottom):0;
  const dpr=Math.max(1,Math.min(info.pixelRatio||2,3,1440/w,2700/h));
  return {width:w,height:h,top,bottom,left:Math.max(0,area.left||0),right:Math.max(0,w-(area.right||w)),dpr};
}
function connect(wx,canvas,opts={}){
  const isPage=!!opts.page;
  let view,ctx,game=null,hidden=false,dead=false,loadId=0,failed=false;
  function size(w,h){
    view=measure(wx,w,h);
    canvas.width=Math.round(view.width*view.dpr);canvas.height=Math.round(view.height*view.dpr);
    ctx=canvas.getContext('2d');
    ctx.scale(canvas.width/view.width,canvas.height/view.height);
    if(game)game.resize(view);
    else if(loadId&&!dead)splash();
  }
  size(opts.width,opts.height);
  const request=canvas.requestAnimationFrame?cb=>canvas.requestAnimationFrame(cb):
    typeof requestAnimationFrame==='function'?cb=>requestAnimationFrame(cb):cb=>setTimeout(()=>cb(Date.now()),17);
  const cancel=canvas.cancelAnimationFrame?i=>canvas.cancelAnimationFrame(i):
    typeof cancelAnimationFrame==='function'?i=>cancelAnimationFrame(i):i=>clearTimeout(i);
  const base=isPage?'/assets/':'assets/';
  function load(file){
    return new Promise((resolve,reject)=>{
      const img=isPage?canvas.createImage():wx.createImage();
      let retried=false;
      const t=setTimeout(()=>reject(Error('资源读取超时 '+file)),15000);
      img.onload=()=>{clearTimeout(t);resolve(img)};
      img.onerror=()=>{
        if(!retried){retried=true;img.src=(isPage?'../../assets/':'/assets/')+file;return}
        clearTimeout(t);reject(Error('无法加载 '+file));
      };
      img.src=base+file;
    });
  }
  function surface(w,h){
    if(!isPage){const off=wx.createCanvas();off.width=w;off.height=h;return off}
    if(wx.createOffscreenCanvas)return wx.createOffscreenCanvas({type:'2d',width:w,height:h});
    return null;
  }
  function splash(){
    const line=failed?'加载未完成，轻触重试':'正在摆盘…';
    ctx.fillStyle='#321707';ctx.fillRect(0,0,view.width,view.height);
    ctx.fillStyle='#ffdfa1';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 23px sans-serif';
    ctx.fillText('撸串儿啦',view.width/2,view.height/2-22);
    ctx.font='15px sans-serif';ctx.fillText(line,view.width/2,view.height/2+26);
  }
  function launch(){
    const n=++loadId;failed=false;splash();
    return Promise.all(['home.jpg','stall.jpg','food.png'].map(load)).then(([home,stall,food])=>{
      if(dead||n!==loadId)return;
      game=makeGame({ctx,view,request,cancel,surface,
        storage:{get:k=>wx.getStorageSync(k),set:(k,v)=>wx.setStorageSync(k,v)},
        sounds:createAudio(()=>wx.createInnerAudioContext(),name=>base+'sound/'+name+'.mp3'),
        reward:createReward(wx,opts.config)}, {home,stall,food});
      if(hidden)game.hide();
      console.info('[撸串儿啦] 游戏画面已就绪');
    }).catch(e=>{
      if(dead||n!==loadId)return;
      console.error('[撸串儿啦] 启动失败',e);
      failed=true;splash();
    });
  }
  const ready=launch();
  function touch(kind,event){
    if(dead||hidden)return;
    if(failed&&kind==='up'){launch();return}
    if(!game)return;
    if(kind==='cancel'){game.cancel();return}
    const items=(event.changedTouches&&event.changedTouches.length?event.changedTouches:event.touches)||[];
    for(let i=0;i<items.length;i++){
      const t=items[i];
      const x=t.x==null?t.clientX:t.x,y=t.y==null?t.clientY:t.y;
      if(Number.isFinite(x)&&Number.isFinite(y))game[kind](x,y,t.identifier==null?0:t.identifier,
        kind==='down'&&event.touches&&event.touches.length===1);
    }
  }
  function hide(){hidden=true;if(game)game.hide()}
  function show(){hidden=false;if(game)game.show()}
  const handlers={TouchStart:e=>touch('down',e),TouchEnd:e=>touch('up',e),TouchCancel:e=>touch('cancel',e),
    Hide:hide,Show:show,WindowResize:()=>size()};
  if(!isPage)for(const name of Object.keys(handlers)){
    const register=wx['on'+name];if(register)register.call(wx,handlers[name]);
  }
  function destroy(){
    dead=true;loadId++;
    if(!isPage)for(const name of Object.keys(handlers)){
      const remove=wx['off'+name];if(remove)remove.call(wx,handlers[name]);
    }
    if(game)game.destroy();game=null;
  }
  return {ready,hide,show,touch,resize:size,destroy};
}
module.exports={connect};
