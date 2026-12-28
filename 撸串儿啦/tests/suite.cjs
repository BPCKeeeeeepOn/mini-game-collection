'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const vm=require('vm'),{spawnSync}=require('child_process');
const {R}=require('../src/controller');
const root=path.resolve(__dirname,'..');
process.chdir(root);
function write(f,o){fs.writeFileSync(path.join(root,'docs',f),JSON.stringify(o,null,2)+'\n')}
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
function checkPackages(){
  const sizes=JSON.parse(fs.readFileSync('docs/build-sizes.json'));
  for(const target of ['miniprogram','minigame']){
    const dir='project/'+target;
    assert(sizes[target]<2*1024*1024);
    const files=fs.readdirSync(dir,{recursive:true});
    for(const file of files){
      const fullname=path.join(dir,file);
      if(file.endsWith('.js'))new vm.Script(fs.readFileSync(fullname,'utf8'),{filename:file});
      if(file.endsWith('.json'))JSON.parse(fs.readFileSync(fullname,'utf8'));
      if(file.startsWith('assets/')&&fs.statSync(fullname).isFile())assert.equal(sha(fs.readFileSync(file)),sha(fs.readFileSync(fullname)));
    }
    assert(!files.some(n=>/\.html$|^node_modules|\.map$/.test(n)));
    const code=fs.readFileSync(dir+'/runtime.js','utf8');
    assert(!/\bdocument\.|\bwindow\.|\beval\(|new Function\(/.test(code));
    // The desktop WeChat compiler injects a missing Babel helper for this
    // call when enhanced compilation is enabled in a standalone project.
    assert(!code.includes('Object.entries('),'unsupported WeChat Objectentries helper');
    assert(!/AppSecret|private_key|BEGIN PRIVATE KEY/.test(code));
  }
  assert.equal(sha(fs.readFileSync('project/minigame/runtime.js')),sha(fs.readFileSync('project/miniprogram/runtime.js')));
  return sizes;
}
function testCompilers(){
  const bin=process.env.WX_COMPILER_PATH||'/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec';
  if(!fs.existsSync(bin+'/wcc')||!fs.existsSync(bin+'/wcsc'))return {present:false};
  const files=['./pages/stall/index.wxml','./app.wxss','./pages/stall/index.wxss'];
  const output={present:true};
  for(const file of files){
    const tool=file.endsWith('wxml')?'wcc':'wcsc';
    const r=spawnSync(path.join(bin,tool),[file],{cwd:path.resolve('project/miniprogram'),timeout:20000});
    assert.equal(r.status,0,tool+' '+String(r.stderr));assert(r.stdout.length>10);
    const code=r.stdout.toString();
    if(tool==='wcc')assert(code.includes('barbecue'));
    else assert(code.includes('height'));
    output[file]={tool,bytes:r.stdout.length};
  }
  return output;
}
function docs(rules,difficulty){
  const names={tap:'单点穿串',lid:'揭盖',ice:'冰封',pair:'双味',wheel:'转盘',trio:'三色',coal:'省炭'};
  let md='# 夜市三十关\n\n每关六盘开局，每盘 2 到 5 块食材，桌上最多同时出现 18 块。大盘每次取一块。空盘移走后，候补盘会沿能通过的入口滑下来。达到食材上限时，取够提示的数量会再次检查空位。小碟里匹配当前签位的食材会自动逐块穿上签，无需再点。第 2 关起可点「看单」预览下一串和最多三盘候补。\n\n下表使用默认双签。暂存下限由食材供应、清盘顺序和有限步搜索核对，实测次数来自一条能过关的路线。两数相同时就能确定最少需要暂存几次。峰值指这条路线同时占用的小碟数。\n\n';
  for(let j=0;j<5;j++){
    md+='## 第 '+(j+1)+' 站 · '+R.chapters[j]+'\n\n';
    md+='| 关卡 | 目标串数 | 开局食材 | 候补盘 | 玩法 | 暂存下限 | 实测次数 | 峰值 |\n|---|---:|---:|---:|---|---:|---:|---:|\n';
    for(const s of rules.traces.slice(j*6,j*6+6)){
      md+='| '+s.id+' '+s.name+' | '+s.skewers+' | '+s.first+' | '+(s.plates-6)+' | '+(s.features.map(k=>names[k]).join('、')||'单点穿串')+' | '+difficulty.levels[s.id-1].parkingBound+' | '+s.parked+' | '+s.peak+' |\n';
    }
    md+='\n';
  }
  fs.writeFileSync('docs/关卡手册.md',md);
}
async function test(){
  const report={config:checkPackages(),wechatCompiler:testCompilers(),schema:1};
  console.log('Checked project files & compilers',report.wechatCompiler);
  const {routes,traces,...metrics}=require('./rules.cjs')();
  report.rules=metrics;
  const difficulty=require('./difficulty.cjs').verify();
  report.difficulty={runsPerPolicy:difficulty.runs,greedyWins:difficulty.levels.filter(s=>s.greedyWins).length,
    firstEightBounds:difficulty.levels.slice(0,8).map(s=>s.parkingBound)};
  write('difficulty.json',difficulty);
  write('routes.json',{traces,routes});docs({traces},difficulty);console.log('Solutions',metrics.complete);
  report.portions=await require('./servings.cjs')();
  report.refills=await require('./refills.cjs')();
  report.skewers=await require('./skewers.cjs')();
  report.pockets=await require('./pockets.cjs')();
  report.gravity=await require('./gravity.cjs')();
  report.autoTray=await require('./auto.cjs')();
  report.recovery=await require('./recovery.cjs')();
  report.nativeAdapter=await require('./native.cjs')();
  report.webComponent=await require('./web.cjs')(process.argv[2]);
  console.log('Save, undo, unlock, adapter and web component OK');
  const campaign=await require('./campaign.cjs')();write('campaign.json',campaign);report.campaign={taps:campaign.taps,levels:campaign.progress.length,restored:campaign.resume,stars:campaign.progress.reduce((n,s)=>n+s.stars,0)};
  write('validation.json',report);console.log('Verified',report.campaign);
}
test().catch(err=>{console.error(err);process.exitCode=1});
