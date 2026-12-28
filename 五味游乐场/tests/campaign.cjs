'use strict';
const fs=require('fs'),assert=require('assert/strict');
const {fixture,memory,game}=require('./fixture.cjs'),{plan,apply}=require('./routes.cjs');
const targets=[{width:390,height:844,top:73,bottom:30},{width:320,height:568,top:56,bottom:18},{width:430,height:932,top:86,bottom:32}];
async function campaign(id){
 console.log('Playing',id);
 const storage=memory(),stats={id,cleared:0,stars:0,inputs:0,resumes:0,route:[]};
 let e=await fixture(id,{storage});
 e.shot('home');e.btn('help');e.shot('help');e.btn('close');e.btn('settings');e.btn('music');e.btn('sound');e.btn('close');
 e.btn('play');
 for(let i=0;i<30;i++){
  assert.equal(e.snap().status.level,i+1);
  const todo=plan(id,i);
  if(i===0||i===1||i===6||i===12||i===18||i===23||i===29)e.shot('stage-'+(i+1));
  for(let j=0;j<todo.length;j++){
   const prev=e.snap().status;
   if(prev.scene!=='game')throw Error(id+' #'+(i+1)+' early end '+prev.line);
   const t=todo[j];apply(e,t);stats.inputs++;
   if(i===0&&j===0&&id!=='sky'){e.shot('interaction')}
   if(i===22&&j===4&&id!=='sky')e.shot('late-active');
   if(i>0&&i%7===1&&j===0&&id!=='sky'&&e.snap().status.scene==='game'&&todo.length>1){
    e.app.hide();const before=e.snap().game;e.app.destroy();
    e=await fixture(id,{storage,view:targets[stats.resumes%3]});
    e.btn('play');assert.deepEqual(e.snap().game,before,'resume '+id+' '+i);stats.resumes++;
   }
  }
  e.step(3);
  const out=e.snap();
  assert.equal(out.status.scene,'won',id+' L'+(i+1)+' '+out.status.line);
  assert.equal(out.result.stars,3,id+' L'+(i+1)+' stars');stats.stars+=out.result.stars;
  if(i===0||i===29)e.shot(i?'final':'win');
  stats.cleared++;stats.route.push({level:i+1,score:out.result.score,inputs:todo.length});
  assert.equal(out.profile.stars[i],3);
  if(i%6===5)console.log(id,'cleared',i+1,'stars',stats.stars);
  if(i<29)e.btn('next');
 }
 e.btn('map');e.shot('map-complete');e.btn('lv29');assert.equal(e.snap().status.level,30);
 e.app.hide();e.app.destroy();e=await fixture(id,{storage});
 assert.deepEqual(e.snap().profile.stars,Array(30).fill(3));
 assert.equal(e.snap().profile.music,false);assert.equal(e.snap().profile.sound,false);
 e.app.destroy();return stats
}
module.exports=campaign;
if(require.main===module)campaign(process.argv[2]).then(s=>{fs.writeFileSync('temp/report-'+s.id+'.json',JSON.stringify(s));console.log('ok')}).catch(e=>{console.error(e);process.exitCode=1});
