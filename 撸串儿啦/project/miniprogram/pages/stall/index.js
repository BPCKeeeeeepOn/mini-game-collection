'use strict';
const {connect}=require('../../runtime.js');
const config=require('../../config.js');
Page({
  data:{error:false},
  onReady(){this.mount()},
  mount(){
    if(this._session||this._loading||this._gone)return;
    this._loading=true;
    wx.createSelectorQuery().in(this).select('#barbecue').fields({node:true,size:true}).exec(list=>{
      this._loading=false;
      if(this._gone)return;
      const c=list&&list[0];
      if(!c||!c.node||!c.width||!c.height){this.setData({error:true});return}
      try{
        this._session=connect(wx,c.node,{page:true,width:c.width,height:c.height,config});
        if(this._hidden)this._session.hide();
        this.setData({error:false});
      }catch(e){console.error(e);this.setData({error:true})}
    });
  },
  onResize(e){const s=e&&e.size;if(this._session&&s)this._session.resize(s.windowWidth,s.windowHeight)},
  onHide(){this._hidden=true;if(this._session)this._session.hide()},
  onShow(){this._hidden=false;if(this._session)this._session.show()},
  onUnload(){this._gone=true;if(this._session)this._session.destroy();this._session=null},
  press(e){if(this._session)this._session.touch('down',e)},
  release(e){if(this._session)this._session.touch('up',e)},
  hold(){},
  cancel(e){if(this._session)this._session.touch('cancel',e)}
});
