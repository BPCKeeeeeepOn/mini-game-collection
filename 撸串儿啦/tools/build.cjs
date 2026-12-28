'use strict';
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const root=path.resolve(__dirname,'..');
process.chdir(root);
const config=require('../config');
const text=k=>fs.readFileSync(k,'utf8');
const json=(p,x)=>{
  if(p.endsWith('project.config.json')&&fs.existsSync(p)&&JSON.stringify(JSON.parse(text(p)))===JSON.stringify(x))return;
  fs.writeFileSync(p,JSON.stringify(x,null,2)+'\n');
};
const mkdir=p=>fs.mkdirSync(p,{recursive:true});
// The desktop simulator reloads on a write, including identical file copies.
const put=(p,data)=>{
  const bytes=Buffer.isBuffer(data)?data:Buffer.from(data);
  if(!fs.existsSync(p)||!fs.readFileSync(p).equals(bytes))fs.writeFileSync(p,bytes);
};
const copy=(a,b)=>{mkdir(path.dirname(b));put(b,fs.readFileSync(a))};
function copyTree(a,b){for(const k of fs.readdirSync(a)){const src=path.join(a,k),dst=path.join(b,k);if(fs.statSync(src).isDirectory())copyTree(src,dst);else copy(src,dst)}}
const build=(entry,format,params={})=>esbuild.buildSync({
  entryPoints:[entry],bundle:true,platform:'neutral',format,write:false,minify:true,charset:'utf8',
  target:['es2018'],tsconfigRaw:{compilerOptions:{alwaysStrict:true}},legalComments:'none',...params
}).outputFiles[0].text;
const native=build('src/native.js','cjs');
const sizes={};
function bytes(p){return fs.readdirSync(p).filter(x=>x!=='project.private.config.json'&&!x.startsWith('.')).reduce((s,k)=>{const f=path.join(p,k),st=fs.statSync(f);return s+(st.isDirectory()?bytes(f):st.size)},0)}
for(const [key,src,type] of [['miniprogram','wechat-app','miniprogram'],['minigame','wechat-game','game']]){
  const dest='project/'+key;mkdir(dest);
  copyTree('platforms/'+src,dest);
  for(const filename of ['home.jpg','stall.jpg','food.png'])copy('assets/'+filename,dest+'/assets/'+filename);
  copyTree('assets/sound',dest+'/assets/sound');
  put(dest+'/runtime.js',native);
  const value=config[key];
  if(value.appid!=='touristappid'&&!/^wx[0-9a-z]{16}$/i.test(value.appid))throw Error('Invalid AppID in config.js');
  if(value.rewardedVideoId&&!/^adunit-[a-zA-Z0-9_-]+$/.test(value.rewardedVideoId))throw Error('Invalid video ad unit');
  put(dest+'/config.js',"module.exports="+JSON.stringify({rewardedVideoId:value.rewardedVideoId})+";\n");
  const previous=fs.existsSync(dest+'/project.config.json')?JSON.parse(text(dest+'/project.config.json')):{};
  const appid=value.appid==='touristappid'&&/^wx/i.test(previous.appid)?previous.appid:value.appid;
  json(dest+'/project.config.json',{...previous,description:'撸串儿啦 · 夜市三十关',compileType:type,
    projectname:'luchuan-'+key,appid,libVersion:previous.libVersion||'3.7.12',
    setting:{...previous.setting,es6:true,enhance:true,postcss:false,minified:true,compileHotReLoad:false,
      urlCheck:true,uploadWithSourceMap:false},packOptions:previous.packOptions||{ignore:[]},condition:previous.condition||{}});
  sizes[key]=bytes(dest);
  if(sizes[key]>2*1024*1024)throw Error('Local 2MiB budget exceeded: '+sizes[key]);
}
const mp3=fs.readdirSync('assets/sound').filter(k=>k.endsWith('.mp3'));
const asUrl=(f,m)=>'data:'+m+';base64,'+fs.readFileSync(f).toString('base64');
function pack(lite,review=false){
  const data=lite?Object.fromEntries(['home','stall','food'].map(k=>[k,asUrl('tools/dev/'+k+(k==='home'?'':'-small')+'.webp','image/webp')])):
   {home:asUrl('assets/home.jpg','image/jpeg'),stall:asUrl('assets/stall.jpg','image/jpeg'),food:asUrl('assets/food.png','image/png')};
  for(const file of mp3)data[path.basename(file,'.mp3')]=asUrl('assets/sound/'+file,'audio/mpeg');
  const script=build('web/preview.js','iife',{define:{__ASSET_MANIFEST__:JSON.stringify(data),__REVIEW__:String(review)}});
  const content=text('web/content.html').replace('<!-- SHORTCUTS -->',lite?text('web/shortcuts.html'):'');
  const frag=content+'\n<script>\n'+script.replace(/<\/script/gi,'<\\/script')+'\n</script>\n';
  if(lite){
    sizes.inline=Buffer.byteLength(frag);
    if(process.argv[2]){
      if(sizes.inline>=1000000)throw Error('Inline preview too large');
      fs.writeFileSync(process.argv[2],frag);
    }
    return;
  }
  const html=text('web/shell.html').replace('<!-- PLAY -->',()=>frag).replace('__HOME__',()=>asUrl('tools/dev/home.webp','image/webp'));
  mkdir('preview');
  if(review){const demo=html.replace('夜市三十关','自由选关试玩');fs.writeFileSync('preview/review.html',demo);sizes.review=Buffer.byteLength(demo)}
  else{fs.writeFileSync('preview/index.html',html);sizes.web=Buffer.byteLength(html)}
}
pack(false);pack(false,true);pack(true);
console.log('Package sizes in bytes',sizes);
mkdir('docs');json('docs/build-sizes.json',sizes);
