'use strict';
// Render the shipping game through ordinary controller input at 120Hz, sampling
// the actual scene at 30fps. Audio uses exactly the assets that shipped.
const fs=require('node:fs'),path=require('node:path'),{once}=require('node:events');
const {spawn,spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const {fixture,art,memory,game}=require('../tests/fixture.cjs');
const {plan,apply}=require('../tests/routes.cjs');
const {createApp}=require('../src/core/app'),{fit}=require('../src/core/layout');
const {smooth,clamp}=require('../src/core/util');
const catalog=require('./catalog.cjs');
process.chdir(path.resolve(__dirname,'..'));
const view={width:720,height:1280},fps=30,sr=24000,targets={cat:2,sea:6,jelly:5,lamp:4,sky:2};
const out='release/玩法实录',tmp='temp/movie';
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(tmp,{recursive:true});
function ff(args,input){
 const result=spawnSync('ffmpeg',['-nostdin','-loglevel','error','-y',...args],{input,maxBuffer:16777216});
 if(result.status!==0)throw Error('ffmpeg '+String(result.stderr).slice(0,800));
 return result.stdout
}
function mix(id,events,length){
 const cache={};
 function sample(k){
  if(!cache[k]){
   const raw=ff(['-i','assets/'+id+'/sound/'+k+'.mp3','-ar',String(sr),'-ac','1','-f','f32le','pipe:1']);
   cache[k]=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
  }
  return cache[k];
 }
 const arr=new Float32Array(Math.ceil(length*sr)),tune=sample('theme');
 let peak=0;
 for(let j=0;j<arr.length;j++)arr[j]=tune[j%tune.length]*.305;
 for(let e of events){
  const a=sample(e.id),offset=Math.round(e.time*sr);
  for(let i=0;i<a.length&&i+offset<arr.length;i++)arr[offset+i]+=a[i]*e.gain*.56;
 }
 for(let i=0;i<arr.length;i++){
   const env=Math.min(1,i/(.08*sr),(arr.length-1-i)/(.36*sr));
   arr[i]=Math.tanh(arr[i]*1.75)*.88*env;
   peak=Math.max(peak,Math.abs(arr[i]))
 }
 return {data:Buffer.from(arr.buffer),peak:+peak.toFixed(4)};
}
async function run(item){
 const {id,title}=item,n=targets[id]-1;
 const storage=memory();
 // Unlock each recorded stage through earlier levels without modifying saves.
 const e=await fixture(id,{storage});e.btn('play');
 for(let i=0;i<n;i++){
   for(let v of plan(id,i))apply(e,v);e.step(4);
   assert.equal(e.snap().status.scene,'won');e.btn(i+1===n?'home':'next');
 }
 e.app.destroy();
 const cv=createCanvas(view.width,view.height),ctx=cv.getContext('2d'),f=fit(view);
 const frames=[],events=[],cooldowns={};let ticks=0,total=0;
 const audio={start(){},set(){},close(){},hide(){},fx(k,gain=1){
  if(cooldowns[k]!==undefined&&ticks-cooldowns[k]<(k==='impact'?7:5))return;
  cooldowns[k]=ticks;events.push({time:ticks/120,id:k,gain})
 }};
 const app=createApp(game(id),await art(id),{ctx,view,audio,storage,now:()=>ticks/120*1000});
 const raw=tmp+'/'+id+'.mp4';
 const proc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','720x1280','-r','30','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','16','-threads','4','-pix_fmt','yuv420p','-movflags','+faststart',raw],{stdio:['pipe','ignore','inherit']});
 const done=once(proc,'close');
 let touch=null,pulse=0;
 function gesture(kind,x,y){
   const px=f.x+f.sx*x,py=f.y+f.sy*y;
   app[kind](px,py,1);
   touch=[px,py];if(kind==='up')pulse=24;else pulse=Infinity;
 }
 const snapshots=new Set();
 function shot(tag){if(snapshots.has(tag))return;snapshots.add(tag);fs.writeFileSync(tmp+'/'+id+'-'+tag+'.jpg',cv.toBuffer('image/jpeg',94))}
 async function advance(nt){
   for(let j=0;j<nt;j++){
    ticks++;app.step(1/120,false);
    if(pulse>0)pulse--;
    if(ticks%4!==0)continue;
    app.render();
    if(touch&&pulse>0){
      ctx.save();ctx.globalAlpha=Math.min(1,pulse/24);
      const rad=pulse===Infinity?20:20+(24-pulse)*.92;
      ctx.beginPath();ctx.arc(...touch,rad,0,Math.PI*2);
      ctx.fillStyle='rgba(255,251,215,.25)';ctx.fill();
      ctx.strokeStyle='#fff9cc';ctx.shadowColor='#33141eaa';ctx.shadowBlur=5;ctx.lineWidth=3;ctx.stroke();
      ctx.beginPath();ctx.arc(...touch,4,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();
      ctx.restore();
    }
    if(ticks===64)shot('title');
    if(ticks===180)shot('start');
    if(ticks===452)shot('play');
    const pixels=ctx.getImageData(0,0,view.width,view.height);
    if(!proc.stdin.write(Buffer.from(pixels.data.buffer)))await once(proc.stdin,'drain');
    total++;
   }
 }
 async function tap(x,y){gesture('down',x,y);await advance(10);gesture('up',x,y)}
 async function drag(x,y,xx,yy,frames){
   gesture('down',x,y);await advance(9);
   for(let j=0;j<frames;j++){const z=smooth((j+1)/frames);gesture('move',x+(xx-x)*z,y+(yy-y)*z);await advance(4)}
   gesture('up',xx,yy);
 }
 await advance(118);await tap(216,682);await advance(64);
 for(const t of plan(id,n)){
  if(t.kind==='drag'){await drag(...t.src,...t.dst,13);await advance(40)}
  if(t.kind==='tap'&&id==='lamp'){await tap(...t.pos);await advance(41)}
  if(t.kind==='tap'&&id==='jelly'){const [x]=t.pos;await drag(216,428,x,424,6);let limit=360;while(app.snapshot().status.st.busy&&limit-->0)await advance(4);await advance(8)}
  if(t.kind==='swap'||t.kind==='shake'){await tap(t.kind==='swap'?216:345,820);await advance(30);while(app.snapshot().status.st.busy)await advance(6)}
  if(t.kind==='fire'){
    if(t.freeze)await tap(216,817);
    await drag(200,635,...t.pos,17);
    while(app.snapshot().status.st.busy)await advance(4);
    await advance(22)
  }
  if(t.kind==='down'||t.kind==='up'){await advance(t.dt);gesture(t.kind,292,800)}
 }
 let rest=450;
 while(!app.snapshot().result&&rest-->0)await advance(4);
 assert.equal(app.snapshot().status.scene,'won',id+': '+app.snapshot().status.line);
 await advance(232);shot('end');
 proc.stdin.end();assert.equal((await done)[0],0);
 const length=total/fps;
 const sound=mix(id,events,length);
 const dest=out+'/'+title+'.mp4';
 ff(['-i',raw,'-f','f32le','-ac','1','-ar',String(sr),'-i','pipe:0','-c:v','copy','-c:a','aac','-b:a','96k','-movflags','+faststart','-shortest',dest],sound.data);
 app.destroy();
 const result={id,title,level:n+1,frames:total,fps,seconds:+length.toFixed(3),events:events.length,peak:sound.peak,path:dest};
 fs.writeFileSync(tmp+'/'+id+'.json',JSON.stringify(result));
 console.log(result);return result
}
function join(){
 const rows=catalog.map(({id})=>JSON.parse(fs.readFileSync(tmp+'/'+id+'.json','utf8')));
 fs.writeFileSync(tmp+'/list.txt',rows.map(r=>"file '"+path.resolve(r.path)+"'").join('\n'));
 ff(['-f','concat','-safe','0','-i',tmp+'/list.txt','-c:v','copy','-c:a','aac','-b:a','96k','-ar',String(sr),'-movflags','+faststart','release/五味游乐场-实玩合集.mp4']);
 fs.writeFileSync('docs/captures.json',JSON.stringify(rows,null,2)+'\n')
}
async function main(){
 if(process.argv[2]==='join')return join();
 for(const item of catalog)if(!process.argv[2]||process.argv[2]===item.id)await run(item);
 if(!process.argv[2])join()
}
main().catch(e=>{console.error(e);process.exit(1)});
