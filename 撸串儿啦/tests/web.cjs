'use strict';
// Isolated component tests of the built document. No browser process or remote data.
const {JSDOM}=require('jsdom'),{createCanvas,Image}=require('@napi-rs/canvas');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {fit}=require('../src/interface');
const {R}=require('../src/controller'),F=require('../src/flow');
async function play(html,width,height,embedded,preview=0){
  const gravity=require('../web/gravity');
  const variant=gravity[preview]?'?stage='+gravity[preview].stage+'&gravity=1':
    preview==='tray'?'?stage=6&tray=1':preview==='pocket'?'?stage=7&drop=1':preview==='swap'?'?stage=6&swap=1':preview===6?'?stage=6&drop=1':preview?'?stage='+preview:'';
  const dom=new JSDOM(html,{url:'http://localhost.localdomain/'+variant});
  const {window}=dom,{document}=window,screen=document.querySelector('canvas');
  const canvas=createCanvas(width,height),jobs=new Map(),errors=[];
  let time=500,index=0,state;
  const imgSrc=Object.getOwnPropertyDescriptor(Image.prototype,'src');
  function InlineImage(){
    const img=new Image();
    Object.defineProperty(img,'src',{set(s){
      assert(s.startsWith('data:image/'));imgSrc.set.call(this,Buffer.from(s.split(',')[1],'base64'));
    }});
    return img;
  }
  if(embedded)window.openai={widgetState:null,setWidgetState:async value=>{state=value}};
  window.addEventListener('error',e=>errors.push(e.message));
  const rect=()=>({left:0,top:0,width,height});
  screen.getBoundingClientRect=rect;
  Object.defineProperty(screen,'width',{get(){return canvas.width},set(v){assert.equal(v,canvas.width)}});
  Object.defineProperty(screen,'height',{get(){return canvas.height},set(v){assert.equal(v,canvas.height)}});
  screen.getContext=()=>canvas.getContext('2d');
  const create=document.createElement.bind(document);
  document.createElement=(name,...a)=>name==='canvas'?createCanvas(1,1):create(name,...a);
  function execute(){
    const script=document.querySelector('script').textContent;
    const init=Function('window','document','Audio','Image','requestAnimationFrame','cancelAnimationFrame','devicePixelRatio','performance','setTimeout','clearTimeout',script);
    init(window,document,function(){this.play=()=>Promise.resolve();this.pause=()=>{}},InlineImage,cb=>{jobs.set(++index,cb);return index},
      n=>jobs.delete(n),1,{now:()=>time},()=>0,()=>{});
  }
  function draw(ms=1250){time+=ms;const todo=Array.from(jobs.values());jobs.clear();todo.forEach(fn=>fn(time))}
  function click(x,y,dt=1290){
    const f=fit({width,height},(screen.getAttribute('aria-label')||'').includes('已穿')?'play':'home');
    for(const name of ['pointerdown','pointerup']){
      const evt=new window.MouseEvent(name,{clientX:x*f.sx+f.x,clientY:y*f.sy+f.y,bubbles:true,button:0});
      screen.dispatchEvent(evt);
    }
    draw(dt);
    if(dt>=1200)for(let i=0;i<5&&jobs.size;i++)draw();
    assert.equal(errors.length,0,errors.join(','));
  }
  const label=()=>screen.getAttribute('aria-label');
  function autoTray(){
    const tray=require('../web/tray'),art=require('../src/paint')(null,R,null,{width:1254},null,'');
    const s=R.replay(5,tray.moves,0,tray.oldFeedLength,tray.manualTrayLength).s;
    draw(1250);
    assert(label().includes('玉米2/3')&&label().includes('暂存 2 块'),label());
    assert(!label().includes('点小碟'));
    const corn=art.position(R.levels[5].pieces[19],s);
    click(corn.x,corn.y);
    assert(label().includes('已穿 7/10 串，牛肉1/3、鸡翅2/3，暂存 0 块'),label());
    click(128,1970);
    assert(label().includes('玉米2/3')&&label().includes('暂存 2 块'),label());
  }
  function showRefill(){
    const replay=require('../web/refill'),art=require('../src/paint')(null,R,null,{width:1254},null,'');
    let s=R.replay(5,replay.moves).s;
    assert(label().includes(replay.cue),label());
    for(const id of [replay.focus,27,28]){
      const pt=art.position(R.levels[5].pieces[id],s);
      click(pt.x,pt.y,220);draw(311);draw(260);draw(470);draw(560);
      s=R.pick(s,id).n;
      assert(label().includes('已穿 '+R.made(s)+'/10'),label());
      if(id===replay.focus)assert(label().includes('补了 2 盘'),label());
    }
    assert.equal(R.made(s),5);
  }
  function swapWing(){
    const replay=require('../web/swap'),art=require('../src/paint')(null,R,null,{width:1254},null,'');
    assert(label().includes('鸡翅2/3')&&label().includes(replay.cue),label());
    let s=R.replay(5,replay.moves).s;
    for(const id of [replay.focus,25,16,17,9,10,15]){
      const pt=art.position(R.levels[5].pieces[id],s);
      click(pt.x,pt.y,405);draw(301);draw(180);draw(340);
      s=R.pick(s,id).n;
      if(id===replay.focus)assert(label().includes('已穿 8/10 串，牛肉0/3、青椒0/3'),label());
      if(id===25)assert(label().includes('青椒1/3')&&label().includes('暂存 0 块'),label());
      if(id===17)assert(!label().includes('青椒')&&!label().includes('鸡翅'),label());
    }
    assert(label().includes('全部穿好啦'),label());
  }
  function sideDrop(){
    const replay=require('../web/pocket'),art=require('../src/paint')(null,R,null,{width:1254},null,'');
    let s=R.replay(6,replay.moves).s;
    assert(label().includes('洋葱2/3')&&label().includes(replay.cue),label());
    for(const id of [replay.focus,19,20]){
      const p=art.position(R.levels[6].pieces[id],s);assert(p);
      click(p.x,p.y,310);draw(310);draw(350);draw(320);
      s=R.pick(s,id).n;
      if(id===9)assert(label().includes('新盘滑入'),label());
      if(id===19)assert(label().includes('已穿 1/9 串')&&label().includes('青椒0/3'),label());
      if(id===20)assert(label().includes('青椒1/3')&&label().includes('暂存 1 块'),label());
    }
  }
  function gravityDrop(key){
    const demo=gravity[key],art=require('../src/paint')(null,R,null,{width:1254},null,'');
    let s=R.replay(demo.stage-1,demo.moves).s;
    assert(label().includes(demo.cue),label());
    const l=R.levels[s.level];
    function tap(id){
      const p=art.position(l.pieces[id],s);assert(p);
      click(p.x,p.y);
      s=R.pick(s,id).n;
    }
    tap(demo.focus);assert(label().includes('补了 2 盘'),label());
    tap(key==='left'?20:17);
    assert(label().includes(key==='left'?'洋葱1/3':'暂存 1 块'),label());
    click(128,1970);click(128,1970);
    assert(label().includes(key==='left'?'暂存 3 块':'鸡翅1/3'),label());
  }
  function finish(stage){
    const art=require('../src/paint')(null,R,null,{width:1254},null,'');
    let s=R.fresh(stage-1);
    for(const id of R.solve(s,1100).plan){
      const slot=s.saucers.indexOf(id);
      const point=slot<0?art.position(R.levels[stage-1].pieces[id],s):art.rest(slot);
      click(point.x,point.y);
      s=R.pick(s,id).n;
      assert(label().includes('已穿 '+R.made(s)+'/'),label());
      assert(label().includes('暂存 '+s.saucers.filter(v=>v!==null).length+' 块'),label());
    }
    assert.equal(s.status,'won');
    assert(label().includes('全部穿好啦'),label());
    return s.parked;
  }
  execute();
  for(let k=0;k<160&&!label().includes('已完成');k++){
    await new Promise(ok=>setTimeout(ok,8));
    if((embedded||preview==='tray')&&jobs.size)draw(1250);
  }
  assert(label().includes('已完成'),label());
  if(embedded||gravity[preview]||preview===6||preview==='swap'||preview==='pocket'||preview==='tray'){
    assert(!state,'preview must not save on load');
    if(embedded||gravity[preview])gravityDrop(preview||'left');
    else if(preview===6)showRefill();else if(preview==='swap')swapWing();else if(preview==='pocket')sideDrop();else autoTray();
    assert.equal(window.localStorage.length,0);
    if(gravity[preview]){dom.window.close();return {preview,width,height,isolated:true,gravity:true,errors}}
    if(preview===6){dom.window.close();return {preview,width,height,isolated:true,cascade:true,errors}}
    if(preview==='swap'){dom.window.close();return {preview,width,height,isolated:true,wingToPepper:true,errors}}
    if(preview==='pocket'){dom.window.close();return {preview,width,height,isolated:true,sideDrop:true,errors}}
    if(preview==='tray'){dom.window.close();return {preview,width,height,isolated:true,autoTray:true,errors}}
    document.querySelector('[data-quick="0"]').click();
    await new Promise(resolve=>setImmediate(resolve));
  }
  if(preview){
    assert(label().includes('第 '+preview+' 关'),label());
    if(R.levels[preview-1].teach)click(470,1250);
    click(350,1970);
    assert(label().includes('备料单'),label());
    const h=613+250+Math.min(R.levels[preview-1].plates.length-6,3)*137;
    click(470,(2052+h)/2+44-116);
    assert(!label().includes('备料单'),label());
    click(580,1970);
    assert(label().includes('点圈')||label().includes('先把这块'),label());
    const parks=[2,8].includes(preview)?finish(preview):undefined;
    assert.equal(window.localStorage.length,0);
    window.dispatchEvent(new window.Event('pagehide'));dom.window.close();
    return {preview,width,height,isolated:true,errors,parks};
  }
  click(470,1400);
  assert(label().includes('第 1 关'),label());
  const sample=canvas.getContext('2d').getImageData(0,0,width,height).data;
  assert(sample[3]===255&&new Set(sample).size>200,'empty game frame');
  if(embedded)fs.writeFileSync(path.join(__dirname,'../docs/screens/embedded.png'),canvas.toBuffer('image/png'));
  const board=F.first(R.levels[0]);
  function piece(u,v){
    const {x,y,a,r}=board[0];click(x+(Math.cos(a)*u-v*Math.sin(a))*r,F.lip+(y+(Math.sin(a)*u+v*Math.cos(a))*r)*F.ky-4);
  }
  piece(-.454,-.07);assert(label().includes('牛肉1/3'),label());
  piece(.46,.085);assert(label().includes('玉米1/3'));
  click(156,1970);assert(label().includes('牛肉1/3'));assert(label().includes('玉米0/3'));
  if(embedded){
    assert(state.privateContent.slots);assert(Buffer.byteLength(JSON.stringify(state))<=16384);
    const saved=JSON.stringify(state.privateContent.slots);
    for(const stage of [2,6,'swap','pocket','tray','left','right',8,0]){
      const ctrl=document.querySelector('[data-quick="'+stage+'"]');assert(ctrl);
      ctrl.click();await new Promise(resolve=>setImmediate(resolve));
      assert.equal(ctrl.getAttribute('aria-pressed'),'true');
      assert.equal(state.privateContent.quick,stage);
      if(gravity[stage]||stage===6||stage==='swap'||stage==='pocket'||stage==='tray'){
        if(gravity[stage])gravityDrop(stage);
        else if(stage===6)showRefill();else if(stage==='swap')swapWing();else if(stage==='tray')autoTray();else sideDrop();
        assert.equal(JSON.stringify(state.privateContent.slots),saved);
      }else if(stage){
        assert(label().includes('第 '+stage+' 关'),label());
        click(350,1970);assert(label().includes('备料单'));
        click(470,1591);assert(!label().includes('备料单'));
        click(580,1970);assert(label().includes('点圈'),label());
        assert.equal(finish(stage),stage===2?2:6);
        assert.equal(JSON.stringify(state.privateContent.slots),saved);
      }else{
        click(470,1400);assert(label().includes('牛肉1/3'),label());
        assert(label().includes('玉米0/3'));
      }
    }
  }else assert(window.localStorage.length===2);
  window.dispatchEvent(new window.Event('pagehide'));dom.window.close();
  return {width,height,embedded,errors,firstDish:true,undo:true,practiceIsolation:embedded||undefined};
}
async function verify(inline){
  const html=fs.readFileSync(path.join(__dirname,'../preview/index.html'),'utf8');
  const reports=[await play(html,375,812,false),await play(html,320,568,false)];
  const review=fs.readFileSync(path.join(__dirname,'../preview/review.html'),'utf8');
  for(const id of ['left','right',2,6,'swap','tray',7,'pocket',8,15,30])reports.push(await play(review,390,844,false,id));
  if(inline)reports.push(await play(fs.readFileSync(inline,'utf8'),312,663,true));
  return reports;
}
module.exports=verify;
if(require.main===module)verify(process.argv[2]).then(console.log).catch(e=>{console.error(e);process.exitCode=1});
