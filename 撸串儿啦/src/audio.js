'use strict';
// A small reusable pool. Background music is opt-in and only starts on input.
function createAudio(factory,resolve){
  let song=null,started=false,active=true,musicOn=false,fxOn=true;
  const effects=[];let cursor=0;
  function handle(item,method){
    if(!item)return;
    try{
      const r=typeof item[method]==='function'?item[method]():null;
      if(r&&r.catch)r.catch(()=>{});
    }catch(_){}
  }
  function configure(prefs,gesture){
    fxOn=prefs.sound;musicOn=prefs.music;started=started||!!gesture;
    if(!fxOn)effects.forEach(x=>handle(x,'stop'));
    if(!active||!musicOn||!started){handle(song,'pause');return}
    try{
      if(!song){song=factory();song.loop=true;song.volume=.30;song.src=resolve('night')}
      if(song.paused!==false)handle(song,'play');
    }catch(_){}
  }
  function play(name){
    if(!active||!fxOn)return;
    try{
      const path=resolve(name);if(!path)return;
      const slot=cursor++%5;let item=effects[slot];
      if(item)handle(item,'stop');else effects[slot]=item=factory();
      item.loop=false;item.volume=name==='slide'?.55:.72;
      if(item.src!==path)item.src=path;
      else if(typeof item.seek==='function')item.seek(0);
      else item.currentTime=0;
      handle(item,'play');
    }catch(_){}
  }
  function hide(){active=false;handle(song,'pause');effects.forEach(x=>handle(x,'stop'))}
  function show(){const resume=!active||!started;active=started=true;if(resume)configure({sound:fxOn,music:musicOn},true)}
  function destroy(){
    hide();for(const item of effects.concat([song])){handle(item,'destroy')}
    effects.length=0;song=null;
  }
  return {configure,play,hide,show,destroy};
}
module.exports={createAudio};
