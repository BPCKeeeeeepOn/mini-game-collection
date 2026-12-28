'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createCanvas,Image}=require('@napi-rs/canvas');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../project/miniprogram');
const {connect}=require(path.join(root,'runtime.js'));
const {blank,storage}=require(path.join(root,'../../src/save'));
const {R}=require(path.join(root,'../../src/controller'));
const {fit}=require(path.join(root,'../../src/interface'));

function saves(stars){
  const data={};
  const io={get:k=>data[k],set:(k,v)=>data[k]=v};
  const db=storage(io,R);
  for(const n of stars){
    const value=blank();
    value.stars[0]=n;value.current=n?1:0;
    db.write(value);
  }
  return {data,read:()=>storage(io,R).read()};
}

// Exercise the shipped bundle. Only the WeChat host, event clock and I/O are simulated.
function boot(t,{data={},badRead,failWrite=false,broken=false}={}){
  const view={width:390,height:844,top:0,bottom:0};
  const canvas=createCanvas(view.width,view.height);
  const ctx=canvas.getContext('2d'),words=[],draw=ctx.fillText.bind(ctx);
  ctx.fillText=(s,...args)=>{words.push(s);draw(s,...args)};
  let writes=0,loads=0;
  const wx={
    getWindowInfo:()=>({windowWidth:view.width,windowHeight:view.height,pixelRatio:1}),
    getStorageSync(k){
      if(k==='luchuan.campaign.'+badRead){badRead=null;throw Error('getStorageSync:fail')}
      return data[k];
    },
    setStorageSync(k,v){writes++;if(failWrite)throw Error('setStorageSync:fail quota');data[k]=v}
  };
  canvas.requestAnimationFrame=()=>1;
  canvas.cancelAnimationFrame=()=>{};
  canvas.createImage=()=>{
    loads++;
    if(broken)return {set src(v){queueMicrotask(()=>this.onerror())}};
    const img=new Image(),src=Object.getOwnPropertyDescriptor(Image.prototype,'src');
    Object.defineProperty(img,'src',{set(file){src.set.call(img,fs.readFileSync(path.join(root,file)))}});
    return img;
  };
  const port=connect(wx,canvas,{page:true});
  t.after(()=>port.destroy());
  function tap(x,y,mode='home'){
    const f=fit(view,mode),finger={x:f.x+x*f.sx,y:f.y+y*f.sy,identifier:5};
    const event={changedTouches:[finger],touches:[finger]};
    words.length=0;
    port.touch('down',event);words.length=0;
    port.touch('up',{...event,touches:[]});
    return words;
  }
  return {port,tap,words,writes:()=>writes,loads:()=>loads,repair(){broken=false},restoreWrites(){failWrite=false}};
}

for(const [ratings,slot] of [[[3],0],[[1,3],1],[[1,3],0]]){
  test('T1-01 读取槽 '+slot+' 抛错一次后开局不得覆盖原有 '+ratings+' 星存档',async t=>{
    const s=saves(ratings),before={...s.data},e=boot(t,{data:s.data,badRead:slot});
    await e.port.ready;
    console.log('startup',e.words.slice(-1));
    e.tap(470,1420);
    console.log('writes',e.writes(),'restored stars',s.read().stars[0]);
    assert.deepEqual(s.read().stars[0],3);
    assert.equal(e.writes(),0);
    assert.deepEqual(s.data,before);
    assert.match(e.words.join(''),/只读/);
  });
}
test('T1-01 损坏 JSON 走备份且允许再次保存',async t=>{
  const s=saves([2,3]);s.data['luchuan.campaign.1']='{';
  const e=boot(t,s);await e.port.ready;
  assert.ok(e.words.includes('已恢复上一份存档'));
  e.tap(470,1420);
  assert.equal(e.writes(),1);
  assert.equal(s.read().stars[0],2);
});
test('T1-02 写失败后继续再暂停，不能显示已保留',async t=>{
  const e=boot(t,{failWrite:true});await e.port.ready;
  e.tap(470,1420);
  assert.match(e.words.join(''),/存储/);
  e.tap(77,78,'play');e.tap(470,1010,'play');
  e.tap(77,78,'play');
  assert.match(e.words.join(''),/本次游戏|本次有效/);
  assert.ok(!e.words.includes('本局进度已保留'));
});
test('T1-02 存储恢复后成功写入，暂停页恢复正常',async t=>{
  const e=boot(t,{failWrite:true});await e.port.ready;e.tap(470,1420);
  e.restoreWrites();e.tap(864,78,'play');
  assert.ok(e.tap(77,78,'play').includes('本局进度已保留'));
});
test('T1-02 设置写失败后如实提示',async t=>{
  const e=boot(t,{failWrite:true});await e.port.ready;e.tap(76,76);
  assert.match(e.tap(680,660).join(''),/本次游戏|本次有效/);
});
test('T1-02 成功保存的暂停页仍确认保留',async t=>{
  const e=boot(t);await e.port.ready;e.tap(470,1420);
  assert.ok(e.tap(77,78,'play').includes('本局进度已保留'));
});
for(const viaPause of [false,true]){
  test('T1-03 '+(viaPause?'暂停':'首页')+'进入设置，底部回到首页',async t=>{
    const e=boot(t);await e.port.ready;
    if(viaPause){
      e.tap(470,1420);e.tap(77,78,'play');e.tap(300,1390,'play');
    }else e.tap(76,76);
    assert.ok(e.words.includes('回到首页'));
    const result=e.tap(470,1850);
    assert.match(result.join(' '),/开始营业|继续穿串.*已过/);
  });
}
test('T1-03 从暂停进入设置，左上角仍回到暂停',async t=>{
  const e=boot(t);await e.port.ready;
  e.tap(470,1420);e.tap(77,78,'play');e.tap(300,1390,'play');
  assert.ok(e.tap(78,80).includes('歇一歇'));
});
test('T1-04 资源加载中 resize 重绘正在摆盘',async t=>{
  const e=boot(t);e.words.length=0;e.port.resize(320,568);
  const resized=e.words.slice();await e.port.ready;
  assert.deepEqual(resized,['撸串儿啦','正在摆盘…']);
});
test('T1-04 资源双路径失败后 resize 仍展示轻触重试',async t=>{
  const e=boot(t,{broken:true});await e.port.ready;
  assert.ok(e.words.includes('加载未完成，轻触重试'));
  e.words.length=0;e.port.resize(320,568);
  assert.deepEqual(e.words,['撸串儿啦','加载未完成，轻触重试']);
});
test('T1-04 失败重试连点只启动一批资源并可进入游戏',async t=>{
  const e=boot(t,{broken:true});await e.port.ready;e.repair();
  e.tap(400,800);e.tap(400,800);
  for(let n=0;n<100&&!e.words.includes('开始营业');n++)await new Promise(ok=>setTimeout(ok,10));
  assert.equal(e.loads(),6);
  assert.ok(e.tap(470,1420).includes('撤回'));
  e.port.hide();e.port.show();
});
