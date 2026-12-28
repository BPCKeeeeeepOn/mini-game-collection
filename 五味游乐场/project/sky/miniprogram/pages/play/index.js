'use strict';
const {connect}=require('../../runtime.js');
Page({
 data:{error:false},
 onReady(){this.mount()},
 mount(){
  if(this._gone||this._loading||this._session)return;
  this._loading=true;
  wx.createSelectorQuery().in(this).select('#stage').fields({node:true,size:true}).exec(items=>{
   this._loading=false;
   if(this._gone)return;
   const o=items&&items[0];
   if(!o||!o.node||!o.width||!o.height){this.setData({error:true});return}
   try{
    this._session=connect(wx,o.node,true,o.width,o.height);
    if(this._hidden)this._session.hide();
    this.setData({error:false});
   }catch(e){this.setData({error:true});console.error(e)}
  })
 },
 onResize(e){if(this._session&&e.size)this._session.size(e.size.windowWidth,e.size.windowHeight)},
 onShow(){this._hidden=false;if(this._session)this._session.show()},
 onHide(){this._hidden=true;if(this._session)this._session.hide()},
 onUnload(){this._gone=true;if(this._session)this._session.close();this._session=null},
 start(e){if(this._session)this._session.touch('down',e)},
 move(e){if(this._session)this._session.touch('move',e)},
 end(e){if(this._session)this._session.touch('up',e)},
 cancel(e){if(this._session)this._session.touch('cancel',e)}
});
