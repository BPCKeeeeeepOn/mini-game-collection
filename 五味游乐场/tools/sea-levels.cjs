'use strict';
const S=require('../src/games/sea.logic'),{clamp,rng}=require('../src/core/util');
function candidates(s,n){
 const result=[];
 const add=(x,y)=>{
  x=Math.round(clamp(x,21,411));y=Math.round(clamp(y,146,691));
  const t=S.aim(x,y,s.from);if(!result.some(u=>Math.abs(t-u.angle)<.009))result.push({x,y,angle:t})
 };
 for(const m of s.mobs){add(m.x,m.y);if(m.k===5){add(m.x+24,m.y);add(m.x-24,m.y)}}
 for(let j=-n;j<=n;j++){
  const a=j*1.24/n;
  const d=Math.min(536,(j>0?408-s.from:s.from-24)/Math.max(.001,Math.abs(Math.sin(a))));
  add(s.from+Math.sin(a)*d,S.origin-d*Math.cos(a))
 }
 return result;
}
function path(l,n=7,ai=true){
 let s=S.initial(l);const route=[];const rnd=rng(12371);
 for(let i=0;i<37&&!s.done;i++){
  const choices=ai?candidates(s,n):[{x:216,y:180,angle:S.aim(216,180,s.from)}];
  const bottom=Math.max(...s.mobs.map(m=>m.y+m.r));
  let best=-1e10,pick,after;
  for(const c of choices){
   const freeze=ai&&s.ice>0&&bottom>=S.limitY-S.D;
   const result=S.simulate(s,l,c.angle,freeze);
   let val=0;
   for(const m of result.mobs){
     const danger=(m.y+m.r)/S.limitY;
     val-=(Math.max(0,m.hp)+m.ice+4)*(1+4*danger**3)-Number(m.k===3||m.k===4)*3;
     if(m.y+m.r>S.limitY-S.D)val-=70;
   }
   val+=result.pearls*2+rnd()*.06;
   if(result.done==='lost')val-=10000;
   if(result.done==='win')val+=50000;
   if(val>best){best=val;after=result;pick=[c.x,c.y,freeze?1:0]}
  }
  route.push(pick);s=after;
 }
 return {route,s}
}
function make(){
 const plans=[],seeds=[];
 for(let n=0;n<30;n++){
  let rec;
  for(let i=0;i<70;i++){
   const spec=S.level(n,i);
   const test=path(spec,7,true);if(test.s.done!=='win'||test.s.round>Math.max(3,spec.budget-2))continue;
   const blind=path(spec,0,false);
   const frozen=test.route.filter(c=>c[2]).length;
   rec={seed:i,path:test.route,worst:blind.s.done,score:test.s.score,best:test.s.best,frozen};
   if((n<2||blind.s.done==='lost')&&(n<15||test.route.length>=6))break;
  }
  if(!rec)throw Error('No trajectory '+(n+1));
  plans.push(rec.path);seeds.push(rec.seed);
  console.log(n+1,rec.seed,rec.path.length,rec.frozen,rec.best,rec.worst,rec.score);
 }
 return {plans,seeds}
}
module.exports={make,path};
if(require.main===module){
 const {plans,seeds}=make(),fs=require('fs');
 fs.writeFileSync('src/games/sea.seeds.json',JSON.stringify(seeds)+'\n');
 fs.writeFileSync('tests/sea.paths.json',JSON.stringify(plans)+'\n')
}
