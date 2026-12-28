'use strict';
const J=require('../src/games/jelly.logic');
const {rng,clamp,copy}=require('../src/core/util');
function choices(s,rnd){
 const sorted=s.balls.slice().sort((a,b)=>a.y-b.y);
 const bins=[56,110,164,216,268,322,376,...sorted.filter(k=>k.k===s.choice||k.ice||s.choice===11).map(k=>k.x)];
 for(let i=0;i<3;i++)bins.push(55+rnd()*320);
 return Array.from(new Set(bins.map(x=>Math.round(clamp(x,32+J.R[s.choice],400-J.R[s.choice])))));
}
function evaluate(t,l,s){
 let value=0,top=0,mass=0;
 for(const b of t.balls){
   const r=J.R[b.k];top=Math.max(top,J.floor-b.y+r);
   mass+=r*r;value-=b.ice?18:0;
   if(b.k===t.choice)value+=(J.floor-b.y)/92;
   value-=(J.floor-b.y)*(.02+r/2000);
 }
 if(t.done==='win')return 1e9;
 if(t.done)return -1e9;
 value+=J.target(t)*4000+t.combo*10+(t.score-s.score)**.55*.18-.098*top-.002*mass;
 if(top>310)value-=(top-310)*1.18;
 return value
}
function route(l,attempt=0){
 const rnd=rng((l.n+100)*19371+attempt*717);
 let s=J.initial(l),log=[];
 for(let k=0;k<145&&!s.done;k++){
   let best=-Infinity,cmd=null,state;
   for(const use of [false,true]){
    const current=copy(s);if(use&&!J.swap(current))continue;
    const candidates=choices(current,rnd);
    for(const v of candidates){
     const t=J.sim(current,l,v);
     const score=evaluate(t,l,s)+rnd()*(attempt?3+attempt:1)-(use?14:0);
     if(score>best){best=score;state=t;cmd=use?['swap',v]:[v]}
    }
   }
   if(s.shakes>0&&s.balls.length>3&&state.combo===0&&s.drops>2&&s.drops%4===0){
    const shake=J.sim(s,l,'shake');
    if(shake.combo>1||state.done==='over'&&!shake.done){state=shake;cmd=['shake']}
   }
   log.push(...cmd);s=state;
 }
 return {log,s}
}
function make(){
 const list=[],plans=[],seeds=[];for(let i=0;i<30;i++){
  for(let j=0;j<40;j++){
  const l=J.level(i,j);l.budget=160;
  const center=216;let test=J.initial(l);
  while(!test.done)test=J.sim(test,l,center);
  if(i>0&&test.done==='win'&&j<20&&test.drops<10)continue;
  let res=route(l,0);
  for(let k=1;k<=4&&(res.s.done!=='win'||res.s.drops>12||i>0&&i<6);k++){
   const r=route(l,k);
   if(r.s.done==='win'&&(r.s.drops<res.s.drops||res.s.done!=='win'))res=r;
  }
  if(res.s.done!=='win'||i===2&&res.s.drops<8||i===6&&res.s.drops<10)continue;
  const lim=res.s.drops+Math.ceil(Math.max(i===0?3:2,res.s.drops*(i<12?.26:i<18?.31:.46)));
  if(i>0&&test.done==='win'&&test.drops<=lim&&j<20)continue;
  if(i>=24&&res.s.drops<22&&j<14)continue;
  seeds.push(j);plans.push(res.log);list.push(lim);
  let blind=J.initial(l);
  l.budget=lim;
  while(!blind.done)blind=J.sim(blind,l,216);
  console.log(i+1,res.s.drops,lim,res.s.topCombo,res.s.score,blind.done,blind.drops);break;
  }
  if(list.length!==i+1)throw Error('no fruit route '+(i+1));
 }
 return {list,plans,seeds}
}
module.exports={make,route};
if(require.main===module){
 const {list,plans,seeds}=make();const fs=require('fs');
 fs.writeFileSync('src/games/jelly.seeds.json',JSON.stringify(seeds)+'\n');
 fs.writeFileSync('src/games/jelly.budgets.json',JSON.stringify(list)+'\n');fs.writeFileSync('tests/jelly.paths.json',JSON.stringify(plans)+'\n')
}
