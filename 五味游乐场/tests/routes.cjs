'use strict';
const assert=require('node:assert/strict');
const Cat=require('../src/games/cat'),C=require('../src/games/cat.logic'),Lamp=require('../src/games/lamp'),L=require('../src/games/lamp.logic');
const jelly=require('./jelly.paths.json'),J=require('../src/games/jelly.logic'),sea=require('./sea.paths.json'),S=require('../src/games/sea.logic');
const sky=require('./sky.paths.json'),A=require('../src/games/sky.logic');
function plan(id,n){
 if(id==='cat'){
  const v=Cat.levels[n],m=C.make(v),s=m.init.slice(),moves=m.solve(s);
  return moves.map(([j,to])=>{const b=m.bodies[j],src=Cat.center(b,s[j]),dst=Cat.center(b,to);s[j]=to;return {kind:'drag',src,dst}})
 }
 if(id==='lamp'){const l=Lamp.levels[n],g=Lamp.shape(l);return L.route(l,l.tiles).map(i=>({kind:'tap',pos:g.at(i)}))}
 if(id==='jelly')return jelly[n].map(v=>Number.isFinite(v)?{kind:'tap',pos:[v,453]}:{kind:v});
 if(id==='sea')return sea[n].map(([x,y,f])=>({kind:'fire',pos:[x,y],freeze:f}));
 if(id==='sky'){
  let prior=0;
  return sky[n].map((val,k)=>{const d=val-prior;prior=val;return {kind:k%2?'up':'down',dt:d}})
 }
 throw Error('game id')
}
function apply(e,v){
 switch(v.kind){
  case 'drag':e.drag(...v.src,...v.dst);e.step(.18,false);break;
  case 'tap':e.touch(...v.pos);e.step(2.8,false);break;
  case 'fire':if(v.freeze)e.btn('freeze');e.touch(...v.pos);e.step(7,false);break;
  case 'down':case 'up':
    for(let j=0;j<v.dt;j++)e.app.step(1/120,false);
    e[v.kind](216,805);break;
  default:e.app.render();e.btn(v.kind);e.step(3,false);break;
 }
}
function verify(){
 const out={};
 for(const id of ['cat','lamp','sea','jelly','sky']){
   const marks=[],end=id==='cat'||id==='lamp'?60:30;
   for(let i=0;i<end;i++){
    if(id==='cat'){
     const l=Cat.levels[i],m=C.make(l),s=m.init.slice();assert(m.valid(s));assert(!m.done(s));let path=m.solve(s);
     assert.equal(l.par,path.length);
     for(const [j,to] of path){
       const [lo,hi]=m.bounds(s,j);assert(to>=lo&&to<=hi);s[j]=to;assert(m.valid(s));
     }
     assert(m.done(s));marks.push(path.length)
    }else if(id==='lamp'){
     const l=Lamp.levels[i],s=l.tiles.slice(),r=L.route(l,s);assert(L.valid(l,s));assert(!L.fire(l,s).won);assert.equal(r.length,l.par);
     for(const k of r){assert(L.rotate(l,s,k));assert(L.valid(l,s))}
     assert(L.fire(l,s).won);marks.push(r.length)
    }else if(id==='jelly'){
     const l=J.level(i);let s=J.initial(l);for(const a of jelly[i]){
      if(a==='swap')assert(J.swap(s));else{s=J.sim(s,l,a);assert(s)}
      assert(s.balls.every(b=>Number.isFinite(b.y)&&b.x>=J.left+J.R[b.k]-.1&&b.x<=J.right-J.R[b.k]+.1&&b.y<=J.floor-J.R[b.k]+.1));
     }
     assert.equal(s.done,'win');assert(s.drops<=Math.floor(l.budget*.8));marks.push(s.drops);
    }else if(id==='sea'){
     const l=S.level(i);let s=S.initial(l);
     for(let [x,y,ice] of sea[i]){
      const angle=S.aim(x,y,s.from);s=S.simulate(s,l,angle,!!ice);
      assert(s.pearls>=l.balls&&s.pearls<=32);assert(!s.active);
     }
     assert.equal(s.done,'win');assert(s.round<=Math.max(3,l.budget-2));
     assert.equal(s.mobs.length,0);marks.push(s.round)
    }else{
     const l=A.level(i),s=A.initial();let k=0,b=false;s.started=true;
     for(let j=0;j<8000&&!s.done;j++){
      if(sky[i][k]===j){b=!b;k++}
      A.tick(s,l,b);assert(s.y>=A.ceiling&&s.y<=A.floor)
     }
     assert.equal(s.done,'win');assert.equal(s.mail,l.count);assert.equal(s.hearts,3);marks.push(s.mail)
    }
   }
   out[id]=marks;
 }
 return out
}
module.exports={plan,apply,verify};
if(require.main===module)console.log(verify());
