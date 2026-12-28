'use strict';
const {Paint}=require('./draw');
const {progress,frontier,cleared}=require('./profile');
const {feedback}=require('./fx');
const {fit,base}=require('./layout');
const {ui}=require('./ui');
const {copy,inside,day,clamp}=require('./util');

function createApp(G,art,port){
 const save=progress(port.storage,G.meta.id),p=new Paint(port.ctx,art),fx=feedback(),audio=port.audio;
 const db=save.p,M=G.meta;
 let view=port.view,scene='home',sheet='',returnSheet='',touch=null,finishDelay=0,note=null;
 let time=0,last=0,frameId=null,hidden=false,disposed=false,dirty=true,lastStatus='',idle=0,saveDue=0;
 const key=()=>a.bonus?30:a.n;
 const a={p,db,meta:M,fx,game:null,ui:null,n:db.current,bonus:false,press:'',buttons:[],today:day(),result:null,dbNotice:save.note(),
  get time(){return time},get calm(){return db.calm},get stage(){return scene},
  sound:(id,v)=>audio.fx(id,v),save:()=>{saveDue=.13;dirty=true},
  finish,toast(s,seconds=1.65){note={s,life:seconds};dirty=true},
  clearNote(){note=null},change:()=>{dirty=true}};
 const u=a.ui=ui(a);
 function syncAudio(){fx.set(db.calm);audio.set(!db.muted&&db.sound&&!hidden,!db.muted&&db.music&&!hidden&&!sheet&&scene==='game'&&!a.result)}
 function persist(){
  saveDue=0;
  if(!save.write()){a.dbNotice=save.note();if(!note)a.toast(a.dbNotice||'存档写入失败',2.4)}
 }
 function saveGame(){
  if(a.game&&!a.result&&scene==='game'){
   const obj=a.game.save();
   db.runs[key()]={date:a.today,s:obj};
  }
  persist();
 }
 function resetTouch(){if(touch&&touch.kind==='field'&&a.game?.cancel)a.game.cancel();touch=null;a.press='';dirty=true}
 function begin(level,bonus=false,fresh=false){
  resetTouch();fx.clear();note=null;
  a.n=level;a.bonus=bonus;a.today=day();a.result=null;finishDelay=0;scene='game';sheet='';returnSheet='';
  const stored=fresh?null:db.runs[key()];
  if(!bonus)db.current=level;
  let current=stored&&(!bonus||!M.daily||stored.date===a.today)?copy(stored.s):null;
  try{a.game=G.create(a,level,current)}
  catch(e){
    if(!current)throw e;
    a.game=G.create(a,level,null);a.toast('进度异常，已保留星级并重开本局');
  }
  db.plays++;syncAudio();saveGame();dirty=true;
 }
 function finish(info){
  if(a.result||scene!=='game')return;
  a.result={...info,stars:info.won?clamp(info.stars||1,1,3):0};
  const v=a.result,n=a.n;
  delete db.runs[key()];saveDue=0;
  if(a.bonus){
   const c=db.challenge;
   c.count++;c.score=Math.max(c.score,v.score||0);
   if(M.daily){c.stars=Math.max(c.stamp===a.today?c.stars:0,v.stars);c.stamp=a.today}
  }else if(v.won){
   db.stars[n]=Math.max(db.stars[n],v.stars);
   const old=db.best[n];db.best[n]=old==null?v.score:M.lower?Math.min(v.score,old):Math.max(v.score,old);
   db.current=n<29&&n===frontier(db)-1?n+1:frontier(db);
  }
  persist();note=null;touch=null;a.press='';syncAudio();
  finishDelay=db.calm?.19:info.wait??.68;
  if(v.won)fx.spawn(216,256,['#f65c63','#ffdd62','#fffdba','#4ee5ba','#7cc6ff'],1.35,'rain');
  audio.fx(v.won?'win':'lose');dirty=true;
 }
 function to(s){
  resetTouch();if(scene==='game'&&a.game&&!a.result)saveGame();
  scene=s;a.game=null;sheet='';returnSheet='';a.result=null;a.bonus=false;finishDelay=0;fx.clear();note=null;syncAudio();
 }
 function panel(s){
  resetTouch();if(scene==='game'&&!sheet&&!a.result)saveGame();
  if(s==='help'||s==='settings')returnSheet=sheet;
  sheet=s;note=null;syncAudio();dirty=true;
 }
 function invoke(id){
  if(!id)return;
  if(id==='mute'){
   const quiet=db.muted||(!db.music&&!db.sound);db.muted=!quiet;
   if(quiet&&!db.music&&!db.sound)db.sound=true;
   syncAudio();persist();if(quiet)audio.fx('tap');a.toast(quiet?'已恢复声音':'已静音',.88);return
  }
  if(id!=='sound')audio.fx(id==='again'||id==='play'?'start':'tap');
  dirty=true;
  if(id==='sound'||id==='music'||id==='calm'){
   if(db.muted&&id!=='calm'){db.sound=false;db.music=false;db.muted=false}
   db[id]=!db[id];syncAudio();persist();
   if(id==='sound'&&db.sound)audio.fx('tap');return;
  }
  switch(id){
   case 'close':panel(returnSheet||'');returnSheet='';return;
   case 'resume':panel('');a.game?.resume?.();return;
   case 'settings':case 'help':case 'pause':panel(id);return;
   case 'home':to('home');return;
   case 'map':to('map');return;
   case 'play':if(cleared(db)===30&&!db.runs[db.current])to('map');else begin(db.current);return;
   case 'next':if(a.n<29)begin(a.n+1);return;
   case 'again':begin(a.n,a.bonus,true);return;
   case 'bonus':begin(M.daily?30+day()%30:30,true);return;
   case 'rescue':{
    if(!a.game?.canUndo?.())return;
    a.result=null;sheet='';fx.clear();syncAudio();a.game.action('undo');saveGame();return}
  }
  if(id.startsWith('lv')&&scene==='map'){
   const n=Number(id.slice(2));if(n>=0&&n<=frontier(db))begin(n);
  }else if(scene==='game'&&!sheet&&!a.result){a.game.action(id);if(saveDue)saveGame()}
 }
 function status(){
   const st=a.game?a.game.status():null;
   const where=sheet||(a.result?(a.result.won?'won':'lost'):scene);
   const line=[M.title,scene==='home'?'首页 已过 '+cleared(db)+' 关':scene==='map'?'选择关卡':a.bonus?M.extra:'第 '+(a.n+1)+' 关',
    st?.text||'',a.result?.line||'',note?.s||'',sheet, a.buttons.map(b=>b.s).join(' ')].filter(Boolean).join('，');
   return {scene:where,level:a.n+1,mode:a.bonus?'bonus':'campaign',line,st};
 }
 function render(){
   dirty=false;a.buttons.length=0;
   const menu=scene==='home',playing=scene==='game';
   base(p,view,menu?art.home:art.stage,u.k.shade);
   if(!sheet)u.ambient(time,menu);
   if(menu)u.home(time);
   else if(scene==='map')u.map();
   else if(playing){
     const [dx,dy]=fx.drift(time);p.tr(dx,dy);a.game.paint(time);p.end();
     u.header();fx.paint(p,false);
   }
   if(a.result&&finishDelay<=0){a.buttons.length=0;u.finish()}
   if(!sheet)fx.paint(p,true);
   if(sheet){a.buttons.length=0;u[sheet]()}
   if(note&&note.life>0&&!sheet&&!a.result){
    const w=clamp(note.s.length*16.3+32,120,403),y=scene==='game'?681:436;
    p.alpha(Math.min(1,note.life*6));u.tag(note.s,216,y,w,40,15.5);p.end()
   }
   p.end();p.end();
   if(port.status){
    const s=status();if(lastStatus!==s.line){lastStatus=s.line;port.status(s)}
   }
 }
 function step(dt,paint=true){
  if(disposed||hidden)return;
  dt=clamp(dt,0,.1);time+=dt;
  if(note){note.life-=dt;if(note.life<=0){note=null;dirty=true}}
  if(!sheet&&scene==='game'){
   if(!a.result)a.game.step(dt);
   else if(finishDelay>0){a.game.celebrate?.(dt);finishDelay=Math.max(0,finishDelay-dt);dirty=true}
   fx.step(dt);
  }
  if(saveDue>0){saveDue-=dt;if(saveDue<=0)saveGame()}
  if(paint)render()
 }
 function active(){return !sheet&&scene==='game'&&(!a.result||finishDelay>0||fx.busy)}
 function frame(){
  frameId=null;if(disposed||hidden)return;
  const now=port.now();let dt=(now-last)/1000;last=now;
  idle+=dt;
  const draw=dirty||(!sheet&&(scene==='game'&&(a.game.live?.()||fx.busy||finishDelay>0)))||idle>=1/27;
  if(draw)idle=0;
  step(dt,draw);schedule()
 }
 function schedule(){
   if(disposed||hidden||frameId!=null||!port.request)return;
   if(active()||dirty||note||saveDue>0||(!sheet&&scene==='home'&&!db.calm))frameId=port.request(frame)
 }
 function drawNow(){if(!disposed&&!hidden){render();schedule()}}
 function convert(x,y){const f=fit(view);return {x:(x-f.x)/f.sx,y:(y-f.y)/f.sy}}
 function hot(pt){
  for(let i=a.buttons.length-1;i>=0;i--){const b=a.buttons[i];if(inside(pt,b.x,b.y,b.w,b.h))return b}
  return null
 }
 function down(x,y,id=0){
  if(touch||disposed||hidden||finishDelay>0)return;
  audio.start();
  const pt=convert(x,y),button=hot(pt);
  if(button){touch={id,kind:'button',button};a.press=button.id}
  else if(scene==='game'&&!sheet&&!a.result){
    note=null;touch={id,kind:'field'};a.game.down(pt.x,pt.y);
  }else return;
  drawNow()
 }
 function move(x,y,id=0){
  if(!touch||touch.id!==id||hidden)return;
  const pt=convert(x,y);
  if(touch.kind==='button')a.press=hot(pt)?.id===touch.button.id?touch.button.id:'';
  else a.game.move?.(pt.x,pt.y);
  dirty=true;schedule()
 }
 function up(x,y,id=0){
  if(!touch||touch.id!==id||disposed||hidden)return;
  const pt=convert(x,y),t=touch;touch=null;a.press='';
  if(t.kind==='button'){if(t.button.id===hot(pt)?.id)invoke(t.button.id)}
  else if(!sheet&&!a.result)a.game.up(pt.x,pt.y);
  drawNow()
 }
 function cancel(){resetTouch();drawNow()}
 function keypress(k,on,repeat){
  if(hidden||disposed)return;
  if(on&&!repeat)audio.start();
  if(on&&!repeat&&(k==='Escape'||k==='p'||k==='P')){
    if(sheet)invoke(sheet==='pause'?'resume':'close');
    else if(a.result||scene==='map')invoke('home');else if(scene==='game')invoke('pause');
  }else if(on&&!repeat&&k==='Enter'){
   if(sheet)invoke(sheet==='pause'?'resume':'close');
   else if(a.result&&finishDelay===0)invoke(a.result.won&&a.n<29&&!a.bonus?'next':'again');
   else if(scene==='home')invoke('play');
  }else if(!sheet&&!a.result&&scene==='game'){
   if(on&&!repeat&&k.toLowerCase()==='r')invoke('again');
   else if(on&&!repeat&&k.toLowerCase()==='z'&&a.game.canUndo?.())invoke('undo');
   else a.game.key?.(k,on,repeat)
  }
  drawNow()
 }
 function hide(){
  if(hidden||disposed)return;resetTouch();
  if(a.result&&finishDelay>0)finishDelay=0;
  if(scene==='game'&&!a.result&&!sheet){sheet='pause';saveGame()}
  hidden=true;audio.hide();if(frameId!=null&&port.cancel)port.cancel(frameId);frameId=null;
 }
 function show(){
  if(!hidden||disposed)return;hidden=false;last=port.now();syncAudio();drawNow()
 }
 function resize(v){view=v;resetTouch();drawNow()}
 function destroy(){if(disposed)return;hide();disposed=true;audio.close()}
 function snapshot(){
  return {status:status(),buttons:copy(a.buttons),profile:copy(db),result:copy(a.result),game:a.game?copy(a.game.save()):null,fit:fit(view)}
 }
 last=port.now();syncAudio();if(save.note())a.toast(save.note(),3);drawNow();
 return {down,move,up,cancel,key:keypress,resize,hide,show,destroy,step,render,snapshot};
}
module.exports={createApp};
