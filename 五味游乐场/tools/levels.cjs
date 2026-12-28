'use strict';
const fs=require('node:fs'),{spawnSync}=require('node:child_process');
process.chdir(require('node:path').join(__dirname,'..'));
const write=(key,data)=>fs.writeFileSync('src/games/'+key+'.json',JSON.stringify(data)+'\n');
for(const key of ['cat','lamp']){
 const levels=require('./'+key+'-levels.cjs')();write(key+'.levels',levels);console.log(key,levels.length)
}
for(const key of ['sea','jelly','sky']){
 const r=spawnSync(process.execPath,['tools/'+key+'-levels.cjs'],{stdio:'inherit'});
 if(r.status!==0)throw Error('Failed to generate '+key);
}
require('../tests/routes.cjs').verify();
console.log('All fixed campaign routes have been replayed.');
