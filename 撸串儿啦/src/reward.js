'use strict';
function createReward(wx,config={}){
  const unit=String(config.rewardedVideoId||'').trim();
  let ad=null,flight=null,timer=null,closed=false;
  // No remote traffic when no media inventory is configured.
  if(!unit)return {label:'解锁',play:()=>Promise.resolve(true),destroy(){}};
  function finish(ok,error){
    if(!flight)return;
    const f=flight;flight=null;clearTimeout(timer);
    if(error)f.reject(error);else f.resolve(ok===true);
  }
  const onClose=event=>finish(!!event&&event.isEnded===true);
  const onError=err=>finish(false,err||Error('ad unavailable'));
  function play(){
    if(closed||flight||!wx||!wx.createRewardedVideoAd)return Promise.reject(Error('ad unavailable'));
    return new Promise((resolve,reject)=>{
      const request={resolve,reject};flight=request;
      timer=setTimeout(()=>finish(false,Error('ad timed out')),120000);
      try{
        if(!ad){
          ad=wx.createRewardedVideoAd({adUnitId:unit});
          ad.onClose(onClose);ad.onError(onError);
        }
        const displaying=()=>{if(request===flight&&!closed)return ad.show()};
        Promise.resolve(displaying()).catch(()=>{
          if(request!==flight||closed)return;
          return Promise.resolve(ad.load()).then(displaying);
        }).catch(err=>{if(request===flight)onError(err)});
      }catch(err){onError(err)}
    });
  }
  function destroy(){
    closed=true;finish(false);
    if(!ad)return;
    try{if(ad.offClose)ad.offClose(onClose);if(ad.offError)ad.offError(onError);if(ad.destroy)ad.destroy()}catch(_){}
    ad=null;
  }
  return {label:'视频解锁',play,destroy};
}
module.exports={createReward};
