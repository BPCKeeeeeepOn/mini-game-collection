'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const assert=require('node:assert/strict'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const catalog=require('../tools/catalog.cjs');
process.chdir(path.join(__dirname,'..'));
fs.mkdirSync('temp',{recursive:true});fs.mkdirSync('docs',{recursive:true});fs.mkdirSync('artifacts/screens',{recursive:true});
const write=(name,doc)=>fs.writeFileSync('docs/'+name,JSON.stringify(doc,null,2)+'\n');
function verifyBuild(){
 const bin=process.env.WX_COMPILER_PATH||'/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec';
 const compiler=fs.existsSync(bin+'/wcc')&&fs.existsSync(bin+'/wcsc');
 const summary={packages:0,wxCompilers:compiler,markup:0,styles:0,media:0};
 for(const {id,title} of catalog){
  const p='project/'+id+'/',web=fs.readFileSync('site/'+id+'.html','utf8');assert(web.includes('<title>'+title+'</title>'));
  assert(!web.includes('/*INSERT*/')&&!web.includes('http://')&&!web.includes('https://'));
  const sounds=fs.readdirSync('assets/'+id+'/sound');assert.equal(sounds.length,14);
  for(const target of ['minigame','miniprogram']){
    const dir=p+target;
    const files=fs.readdirSync(dir,{recursive:true});
    let total=0;
    for(const name of files){
     const file=path.join(dir,name);
     if(!fs.statSync(file).isFile()||name.endsWith('project.private.config.json')||name.startsWith('.'))continue;
     total+=fs.statSync(file).size;
     if(file.endsWith('.js'))new vm.Script(fs.readFileSync(file,'utf8'),{filename:file});
     if(file.endsWith('.json'))JSON.parse(fs.readFileSync(file));
     if(name.startsWith('assets/')){
      assert(fs.readFileSync(file).equals(fs.readFileSync('assets/'+id+'/'+name.substring(7))));summary.media++;
     }
    }
    assert(total<=2*1024*1024);
    const game=fs.readFileSync(dir+'/runtime.js','utf8');
    assert(!/document\.|window\.|Object\.entries\(|new Function\(|\beval\(|private_key|AppSecret|test\/paths/.test(game));
    for(const f of ['home.jpg','atlas.png','stage.jpg',...sounds.map(n=>'sound/'+n)])assert(files.includes('assets/'+f));
    if(target==='miniprogram'&&compiler){
     for(let f of ['./pages/play/index.wxml','./app.wxss','./pages/play/index.wxss']){
      const key=f.endsWith('.wxml')?'wcc':'wcsc';
      const r=spawnSync(bin+'/'+key,[f],{timeout:16000,cwd:dir});assert.equal(r.status,0,String(r.stderr));assert(r.stdout.length>15);
      if(key==='wcc'){assert(r.stdout.includes('stage'));summary.markup++}else summary.styles++
     }
    }
    summary.packages++;
  }
  assert(fs.readFileSync(p+'minigame/runtime.js').equals(fs.readFileSync(p+'miniprogram/runtime.js')))
 }
 return summary
}
async function run(){
 const info={version:require('../package.json').version,build:verifyBuild()};
 console.log('Project validation',info.build);
 const routes=require('./routes.cjs').verify();
 write('routes.json',routes);
 info.routes={main:150,bonus:routes.cat.length+routes.lamp.length-60};
 info.tests=await require('./interactions.cjs').run();
 console.log('Menus, failure, re-entry, bonus modes OK');
 info.web=await require('./web.cjs').run();console.log('Web and both lobbies OK');
 info.native=await require('./native.cjs').run();console.log('Native adapter checks',info.native.length);
 const details=[];
 for(const {id}of catalog){
   const d=await require('./campaign.cjs')(id);assert.equal(d.stars,90);details.push(d)
 }
 write('campaign.json',details);
 info.campaign={complete:details.reduce((s,v)=>s+v.cleared,0),stars:details.reduce((s,v)=>s+v.stars,0),actions:details.reduce((s,v)=>s+v.inputs,0)};
 assert.equal(info.campaign.complete,150);assert.equal(info.campaign.stars,450);
 const stress=require('./stress.cjs')();write('stress.json',stress);info.usage={fruitDrops:stress.states,fruitMaxPenetration:stress.peakOverlap,unattendedSkyWins:stress.unattended,straightSeaWins:stress.straight};
 write('validation.json',info);console.log('Verified',info.campaign,info.usage);
}
run().catch(e=>{console.error(e.stack?.slice(0,1600)||String(e));process.exitCode=1});
