'use strict';
const S=require('../src/games/sky.logic');
function pilot(l,s,look=.24){
 if(!s.started)return true;
 const g=l.gate(Math.min(s.next,l.infinite?s.next:l.count-1)),d=g.x-s.x,prev=s.next?l.gate(s.next-1):null;
 const from=prev?S.mailHeight(prev,s.time):S.startY;
 const offset=1-(d-look*S.vx(s,l))/l.space,w=Math.min(1,Math.max(0,offset));
 const yy=from+(S.mailHeight(g,s.time+look)-from)*w*w*(3-2*w);
 return s.y+s.vy*.082+s.wind*.05>yy;
}
function fly(n,period=12,look=.24){
 const l=S.level(n),s=S.initial(),keys=[];let held=false;
 for(let i=0;i<12000&&!s.done;i++){
  if(i%period===0){
   const v=pilot(l,s,look);if(v!==held){keys.push(i);held=v}
   if(held)s.started=true;
  }
  S.tick(s,l,held)
 }
 return {s,keys}
}
module.exports={fly,pilot};
if(require.main===module){
 let result=[],easy=0;
 for(let i=0;i<30;i++){
   let best=fly(i,18,.208);
   if(best.s.done==='win')easy++;
   for(const p of [35,32,30,28,26,25,24,22,20,18,16,14,12,10,8]){
     if(best.s.mail===S.level(i).count&&best.s.hearts===3)break;
     let test=fly(i,p,.175);
     if(test.s.mail!==S.level(i).count)for(const f of [.1,.225,.29,.35,.44]){
       const alt=fly(i,p,f);
       if(alt.s.mail>=test.s.mail&&alt.s.hearts>=test.s.hearts)test=alt;
       if(test.s.mail===S.level(i).count&&test.s.hearts===3)break;
     }
     if(test.s.mail>=best.s.mail&&test.s.hearts>=best.s.hearts)best=test;
   }
   const s=best.s,l=S.level(i);
   console.log(i+1,l.count,l.target,s.mail,s.hearts,s.done,+s.time.toFixed(1),best.keys.length);
   if(s.done!=='win'||s.mail!==l.count||s.hearts!==3)throw Error('No perfect delivery '+(i+1));
   result.push(best.keys)
 }
 console.log('150ms controls',easy);
 require('fs').writeFileSync('tests/sky.paths.json',JSON.stringify(result)+'\n');
}
