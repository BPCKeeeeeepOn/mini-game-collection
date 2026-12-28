'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {fixture,memory}=require('./fixture.cjs'),{plan,apply}=require('./routes.cjs');
const {progress}=require('../src/core/profile');
const {rng}=require('../src/core/util');
const catalog=require('../tools/catalog.cjs');
function lastProfile(db,id){return progress(db,id).p}
function backup(){
 const mem=memory(),one=progress(mem,'a'),p=one.p;
 p.stars[0]=3;p.current=1;assert(one.write());
 p.stars[1]=2;p.current=2;assert(one.write());
 const two=progress(mem,'a');assert.deepEqual(two.p.stars,p.stars);
 mem.data['wu.arcade.a.1']='invalid';const restored=progress(mem,'a');
 assert.equal(restored.p.stars[0],3);assert.equal(restored.p.stars[1],0);
 assert(restored.note().includes('备用'));
 const newer=progress(mem,'b');newer.p.v=7;newer.write();const older=progress(mem,'b');assert(!older.write());
 assert.equal(lastProfile(mem,'c').stars[0],0);
 const nomem=progress({get(){throw Error()},set(){throw Error()}},'b');assert.equal(nomem.write(),false);
 return {backup:true,separate:true,writeProtection:true,unavailable:true}
}
async function test(id){
 let e=await fixture(id),s=()=>e.snap(),first=()=>s().status;
 const phase=k=>assert.equal(first().scene,k,id+' scene '+first().line);
 const storage=e.storage;
 e.btn('map');assert(!s().buttons.some(b=>b.id==='lv1'));e.touch(120,168);phase('map');e.btn('home');
 e.btn('play');phase('game');
 e.btn('mute');assert(s().profile.muted);e.btn('mute');assert(!s().profile.muted);
 e.btn('pause');e.btn('settings');e.btn('calm');e.btn('sound');e.btn('music');e.btn('close');phase('pause');
 e.btn('resume');phase('game');
 const beginning=s().game;
 e.down(216,380);e.app.cancel();e.up(216,380);
 if(id!=='sky')assert.deepEqual(s().game,beginning,'cancel '+id);
 e.btn('pause');e.btn('again');
 // Save during a move. Restored games keep the complete puzzle/flight state.
 const init=plan(id,0)[0];
 if(id==='sky'){e.down(216,801);e.step(.27);e.up(216,801);e.step(.2)}
 else if(id==='cat')e.drag(...init.src,...init.dst);
 else{e.touch(...init.pos);e.step(.12)}
 e.app.hide();const held=s().game;e.step(1,false);assert.deepEqual(s().game,held);
 e.app.destroy();e=await fixture(id,{storage});e.btn('play');
 assert.deepEqual(s().game,held,'restored '+id);assert.equal(s().profile.calm,true);
 if(id==='sky'){assert(!first().st.active);e.step(1);assert.deepEqual(s().game,held);e.down(216,700);e.step(.12);e.up(216,700);assert(first().st.active)}
 if(id==='jelly'||id==='sea'){e.step(6);assert(!first().st.busy)}
 if(id==='lamp'||id==='cat'){
  e.btn('hint');assert(first().st.hint!==-1);
  e.btn('undo');assert.equal(first().st.moves,0)
 }
 e.btn('pause');e.btn('again');phase('game');
 switch(id){
 case 'cat':
  for(let i=0;i<3;i++){e.drag(240,350,240,470);e.drag(240,478,240,350)}
  break;
 case 'lamp':
  for(let i=0;i<6;i++){e.touch(105,294);e.step(.12,false)}break;
 case 'jelly':
  for(let x of [268,131,194,145,213,75,317]){e.touch(x,420);e.step(2,false)}
  break;
 case 'sea':
  e.btn('freeze');assert(first().st.frozen);e.btn('freeze');assert(!first().st.frozen);
  for(let i=0;i<12&&first().scene==='game';i++){e.touch(216,310);e.step(7,false)}
  break;
 case 'sky':
  e.touch(224,805);e.step(14);break
 }
 e.step(1);phase('lost');e.shot('retry');
 if(id!=='sky'){
  e.btn('rescue');phase('game');e.btn('pause');e.btn('again');phase('game')
 }else e.btn('again');
 phase('game');
 e.btn('pause');e.btn('home');phase('home');
 const beforeBonus=s().profile.runs[0];assert(beforeBonus);
 e.btn('bonus');phase('game');assert.equal(first().mode,'bonus');e.shot('extra');
 const tracked=first().level-1;
 if(id==='cat'||id==='lamp'){
  for(const t of plan(id,tracked))apply(e,t);
  e.step(1);phase('won');assert.equal(s().profile.challenge.stars,3);
 }else{
   let count=0;while(first().scene==='game'&&count++<190){
    e.touch(216,id==='sky'?804:409);e.step(id==='sky'?16:id==='sea'?7:2,false)
   }
   e.step(1.6);phase('lost');assert.equal(s().profile.challenge.count,1);assert(s().profile.challenge.score>=0);
 }
 assert.deepEqual(s().profile.stars,Array(30).fill(0));
 assert.deepEqual(s().profile.runs[0],beforeBonus);
 e.btn('home');e.btn('play');phase('game');assert.equal(first().mode,'campaign');
 e.btn('pause');e.btn('map');e.btn('lv0');phase('game');
 e.app.destroy();return {id,bonus:true,resume:true,failure:true,restart:true,settings:true,restore:true,undo:id!=='sky'}
}
async function run(){
 const result=[];for(const {id}of catalog)result.push(await test(id));
 return {backup:backup(),result}
}
module.exports={run,test};
if(require.main===module)run().then(console.log).catch(e=>{console.error(e);process.exitCode=1});
