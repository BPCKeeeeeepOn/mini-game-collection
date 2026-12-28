'use strict';
function audio(factory,files){
 const banks={},last={};let alive=true,music=null,active=false,muted=true,started=false;
 function create(id){
  let a;
  try{
   a=factory();a.src=files[id];a.volume=id==='theme'?.36:.7;
   if(a.onError)a.onError(()=>{});
   if('obeyMuteSwitch' in a)a.obeyMuteSwitch=true;
   return a;
  }catch(_){return null}
 }
 function play(a,restart){
  if(!a||!alive)return;
  try{
   if(restart){
    if(typeof a.stop==='function')a.stop();else a.currentTime=0;
   }
   const r=a.play();if(r&&r.catch)r.catch(()=>{});
  }catch(_){}
 }
 function sync(){
  if(active&&started){
   if(!music){music=create('theme');if(music)music.loop=true}
   if(music&&music.paused!==false)play(music,false);
  }else if(music){try{music.pause()}catch(_){}}
 }
 function fx(id,level=1){
   if(!alive||muted||!files[id]||!started)return;
   const time=Date.now();if(time-(last[id]||0)<(id==='impact'?55:34))return;
   last[id]=time;const bank=banks[id]||(banks[id]=[]);
   let node=bank.find(a=>a.paused||a.ended);
   if(!node&&bank.length<(id==='impact'||id==='pop'?3:2)){node=create(id);if(node)bank.push(node)}
   if(!node){node=bank.shift();if(node)bank.push(node)}
   if(node){node.volume=.68*level;play(node,true)}
 }
 function quiet(){
  for(const k of Object.keys(banks))for(const a of banks[k])try{a.pause()}catch(_){}
 }
 return {
  start(){if(!started){started=true;sync()}},
  set(s,bgm){muted=!s;active=bgm;if(muted)quiet();sync()},
  hide(){active=false;sync();quiet()},fx,
  close(){alive=false;quiet();for(const k of Object.keys(banks).concat(['theme']))for(const a of k==='theme'?[music]:banks[k])if(a)try{a.pause();if(a.destroy)a.destroy()}catch(_){}}
 }
}
module.exports={audio};
