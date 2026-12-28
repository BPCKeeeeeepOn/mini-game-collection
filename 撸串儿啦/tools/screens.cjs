const {artwork,env}=require('../tests/fixture.cjs');
const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs'),path=require('path');
const output=path.join(__dirname,'../docs/screens');
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const images=await artwork();
 const width=390,height=844,all=[];
 function shot(e,k){let dst=path.join(output,k+'.png');e.shoot(dst);const buffer=createCanvas(width,height);buffer.getContext('2d').putImageData(e.canvas.getContext('2d').getImageData(0,0,width,height),0,0);all.push(buffer)}
 let e=env(images);shot(e,'home');e.tap('map');shot(e,'map');e.tap('home');e.tap('book');shot(e,'book');e.tap('home');e.tap('settings');shot(e,'settings');e.tap('goHome');
 e.start();shot(e,'first');e.tap(0);e.tap(1,false);e.frame(310);shot(e,'slide');e.settle();e.tap('pause');shot(e,'pause');e.session.destroy();
 for(const k of [2,3,4,5,6,7,8,11,15,19,20,23,30]){
  e=env(images,{level:k-1});e.tap('start');if(e.session.snapshot().modal==='lesson'){if(k===7)shot(e,'lesson');e.tap('resume')}
  shot(e,'level-'+k);e.tap('hint');if(k===30)shot(e,'hint');e.session.destroy();
 }
 const sheet=createCanvas(4*300,Math.ceil(all.length/4)*650);
 const c=sheet.getContext('2d');c.fillStyle='#24130f';c.fillRect(0,0,sheet.width,sheet.height);
 all.forEach((im,k)=>c.drawImage(im,k%4*300,Math.floor(k/4)*650,299,648));
 fs.writeFileSync(path.join(output,'all.png'),sheet.toBuffer('image/png'));
 for(const i of [0,1,6,7,14,29]){
   const small=env(images,{level:i,view:{width:320,height:568,top:56,bottom:16}});
   small.start();small.shoot(path.join(output,'small-'+(i+1)+'.png'));small.session.destroy()
 }
})().catch(err=>{console.error(err);process.exitCode=1})
