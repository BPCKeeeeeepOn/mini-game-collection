'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {createRequire}=require('node:module');
const {createCanvas,Image}=require('@napi-rs/canvas');

function mount(t){
  const root=path.resolve(__dirname,'../../project/miniprogram');
  const file=path.join(root,'pages/stall/index.js');
  const pending=[],frames=new Map();
  let page,seq=0;
  const canvas=createCanvas(390,844);
  canvas.requestAnimationFrame=cb=>{frames.set(++seq,cb);return seq};
  canvas.cancelAnimationFrame=id=>frames.delete(id);
  canvas.createImage=()=>{
    const img=new Image(),src=Object.getOwnPropertyDescriptor(Image.prototype,'src');
    Object.defineProperty(img,'src',{set(v){src.set.call(img,fs.readFileSync(path.join(root,v)))}});
    return img;
  };
  const wx={
    getWindowInfo:()=>({windowWidth:390,windowHeight:844,pixelRatio:1}),
    getStorageSync:()=>'',
    createSelectorQuery:()=>({
      in(p){assert.equal(p,page);return this},
      select(id){assert.equal(id,'#barbecue');return this},
      fields(params){assert.ok(params.node&&params.size);return this},
      exec(cb){pending.push(cb)}
    })
  };
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{
    wx,require:createRequire(file),Page(p){page=p;p.setData=d=>Object.assign(p.data,d)},console
  },{filename:file});
  t.after(()=>page.onUnload());
  page.onShow();page.onReady();
  return {page,pending,frames,canvas,resolve:()=>pending.shift()([{node:canvas,width:390,height:844}])};
}

test('无画布时显示重试，重复点击合并，恢复后挂载一次',async t=>{
  const {page,pending,resolve,frames}=mount(t);
  pending.shift()([]);assert.equal(page.data.error,true);
  page.mount();page.mount();assert.equal(pending.length,1);
  resolve();await page._session.ready;
  assert.equal(page.data.error,false);assert.equal(frames.size,1);
  page.mount();assert.equal(pending.length,0);
});
test('卸载后到达的查询结果不会启动游戏',t=>{
  const {page,resolve,frames}=mount(t);
  page.onUnload();resolve();
  assert.equal(page._session,null);assert.equal(frames.size,0);
});
test('初始化期间隐藏，恢复后只有一个动画循环，resize 与卸载正常',async t=>{
  const {page,resolve,frames,canvas}=mount(t);
  page.onHide();resolve();await page._session.ready;
  assert.equal(frames.size,0);
  page.onShow();page.onShow();assert.equal(frames.size,1);
  page.onResize({size:{windowWidth:320,windowHeight:568}});
  assert.deepEqual([canvas.width,canvas.height],[320,568]);
  page.onUnload();assert.equal(frames.size,0);
});
