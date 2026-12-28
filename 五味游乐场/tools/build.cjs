'use strict';
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const {loadImage,createCanvas}=require('@napi-rs/canvas');
const cwd=path.join(__dirname,'..');
process.chdir(cwd);
const catalog=require('./catalog.cjs');
function put(file,value){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const data=Buffer.isBuffer(value)?value:Buffer.from(value);
 if(!fs.existsSync(file)||!fs.readFileSync(file).equals(data))fs.writeFileSync(file,data)
}
const json=(f,value)=>put(f,JSON.stringify(value,null,2)+'\n');
const text=f=>fs.readFileSync(f,'utf8');
const copy=(a,b)=>put(b,fs.readFileSync(a));
const bytes=p=>fs.readdirSync(p).filter(k=>k[0]!=='.'&&k!=='project.private.config.json').reduce((s,k)=>{
 const f=path.join(p,k);return s+(fs.statSync(f).isDirectory()?bytes(f):fs.statSync(f).size)
},0);
const data=(file,mime)=>'data:'+mime+';base64,'+fs.readFileSync(file).toString('base64');
const compile=(id,target,define)=>esbuild.buildSync({
 entryPoints:['src/ports/'+target+'.js'],bundle:true,write:false,format:target==='wechat'?'cjs':'iife',platform:'neutral',
 alias:{'@game':path.join(cwd,'src/games',id+'.js')},target:['es2018'],charset:'utf8',minify:true,
 legalComments:'none',define,logLevel:'silent'
}).outputFiles[0].text;
const safeJS=s=>s.replace(/<\/script/gi,'<\\/script');
function buildGame(entry){
 const {id,title}=entry,asset='assets/'+id+'/';
 const frames=JSON.parse(text(asset+'frames.json'));
 const sounds=fs.readdirSync(asset+'sound').filter(n=>n.endsWith('.mp3')).map(f=>f.slice(0,-4)).sort();
 const media={home:data(asset+'home.jpg','image/jpeg'),stage:data(asset+'stage.jpg','image/jpeg'),atlas:data(asset+'atlas.png','image/png'),frames,sound:{}};
 for(const key of sounds)media.sound[key]=data(asset+'sound/'+key+'.mp3','audio/mpeg');
 const js=compile(id,'web',{__MEDIA__:JSON.stringify(media)});
 const solo=text('web/solo.html').replace(/GAME_TITLE/g,title).replace('/*INSERT*/',()=>safeJS(js));
 put('site/'+id+'.html',solo);
 const native=compile(id,'wechat',{__SOUND__:JSON.stringify(sounds),__FRAMES__:JSON.stringify(frames)});
 if(/Object\.entries\(|\bdocument\.|\bwindow\.|\beval\(|new Function\(/.test(native))throw Error('Unsupported WeChat helper: '+id);
 const sizes={web:Buffer.byteLength(solo)};
 for(const key of ['miniprogram','minigame']){
  const root='project/'+id+'/'+key+'/',page=key==='miniprogram';
  const file=root+'project.config.json';
  const old=fs.existsSync(file)?JSON.parse(text(file)):{};
  const conf={...old,description:title,compileType:page?'miniprogram':'game',projectname:'wu-'+id+'-'+key,appid:old.appid||'touristappid',libVersion:old.libVersion||'3.7.12',
    setting:{...old.setting,es6:true,enhance:true,postcss:false,minified:true,compileHotReLoad:false,uploadWithSourceMap:false,urlCheck:true},
    packOptions:old.packOptions||{ignore:[]},condition:old.condition||{}};
  json(file,conf);
  if(page){
   put(root+'app.js','App({});\n');put(root+'app.wxss','page{background:#132345;overflow:hidden;}\n');
   json(root+'app.json',{pages:['pages/play/index'],window:{navigationStyle:'custom',backgroundColor:'#132345',navigationBarTextStyle:'white',navigationBarTitleText:title,pageOrientation:'portrait',enablePullDownRefresh:false},sitemapLocation:'sitemap.json'});
   json(root+'sitemap.json',{rules:[{action:'allow',page:'*'}]});
   copy('src/ports/page.js',root+'pages/play/index.js');json(root+'pages/play/index.json',{disableScroll:true});
   for(const ext of ['wxml','wxss'])copy('src/ports/index.'+ext,root+'pages/play/index.'+ext);
  }else{
   json(root+'game.json',{deviceOrientation:'portrait',showStatusBar:false});
   copy('src/ports/game.js',root+'game.js');
  }
  put(root+'runtime.js',native);
  for(const f of ['home.jpg','stage.jpg','atlas.png',...sounds.map(k=>'sound/'+k+'.mp3')])copy(asset+f,root+'assets/'+f);
  sizes[key]=bytes(root);if(sizes[key]>=2097152)throw Error('2 MiB local budget: '+id+' '+sizes[key]);
 }
 return sizes
}
async function poster(src,w,h,q){
 const a=await loadImage(src),canvas=createCanvas(w,h),ctx=canvas.getContext('2d');
 ctx.imageSmoothingQuality='high';ctx.drawImage(a,0,0,w,h);
 return 'data:image/jpeg;base64,'+canvas.toBuffer('image/jpeg',q).toString('base64')
}
async function main(){
 const builds={};for(const item of catalog)builds[item.id]=buildGame(item);
 const cards=[];
 for(const item of catalog)cards.push({...item,cover:await poster('assets/'+item.id+'/home.jpg',431,864,88)});
 const hero=await poster('art/arcade.png',1942,809,90);
 const base=text('web/hall.html').replace('/*HERO*/',()=>hero).replace('/*ITEMS*/',()=>JSON.stringify(cards));
 const standalone={};for(const {id}of catalog)standalone[id]=text('site/'+id+'.html');
 const index=base.replace('/*PAGES*/','null'),offline=base.replace('/*PAGES*/',()=>safeJS(JSON.stringify(standalone)));
 put('site/index.html',index);
 put('release/五味游乐场.html',offline);
 const summary={builds,webPortal:Buffer.byteLength(index),offline:Buffer.byteLength(offline)};
 json('docs/builds.json',summary);console.log(summary)
}
main().catch(e=>{console.error(e);process.exitCode=1})
