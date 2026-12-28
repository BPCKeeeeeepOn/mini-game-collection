'use strict';
const {clamp,TAU,rng}=require('../core/util');
const hz=120,planeX=95,ceiling=143,floor=679,startY=398,radius=16;
function level(n){
 const infinite=n>=30;
 const index=infinite?2:n,chapter=Math.floor(index/6),stage=index%6;
 const count=infinite?0:6+chapter*3+Math.floor(stage*.66);
 const target=infinite?0:Math.ceil(count*(.43+.071*chapter+stage*.013));
 const pace=infinite?129:120+14*chapter+4.4*stage,speed=pace;
 const space=infinite?220:236-5*chapter-stage*2;
 const gaps=[];
 function gate(i){
   if(gaps[i])return gaps[i];
   let height=startY;
   for(let k=0;k<=i;k++){
    if(gaps[k]){height=gaps[k].base;continue}
    const difficulty=infinite?Math.min(29,2+Math.floor(k*.72)):index;
    const zone=Math.floor(difficulty/6),step=difficulty%6;
    const rnd=rng(773511+(n+9)*87071+(k+1)*14593);
    rnd();rnd();
    const half=164-zone*12-step*3.65;
    const swing=zone>=1&&k%3!==0?15+zone*6:0;
    const border=half+swing+9;
    let dst=height;
    if(k>0){
      const gap=65+rnd()*(65+zone*13);
      let sign=height>487?-1:height<335?1:rnd()>.54?1:-1;
      dst=clamp(height+sign*gap,ceiling+border,floor-border);
      if(Math.abs(dst-height)<50)dst=clamp(height-sign*gap*.88,ceiling+border,floor-border)
    }
    const wind=k>=1&&zone>=2&&k%3!==1?(rnd()>.5?1:-1)*(34+7*zone):0;
    const balloon=zone>=3&&k%3===2?(k%2?1:-1):0;
    const topBot=zone>=4&&k%3===0?1:0;
    const center=dst;
    const item=k%5===3?'stamp':'mail';
    // Late flights have off-centre letters. Going through the middle
    // remains a safe choice even when a stamp is close to a cloud edge.
    const offset=k===0||difficulty===0?0:(balloon?-balloon:rnd()>.5?1:-1)*
      Math.min(half-51,Math.round((16+zone*7+step*1.2)*(.52+rnd()*.52)));
    gaps[k]={i:k,x:(n===0?239:261)+k*space,base:center,half,swing,offset,rate:.83+rnd()*.85,phase:TAU*rnd(),wind,balloon,topBot,item};
    const spot=gaps[k];
    if(k){
      const prev=gaps[k-1],t=spot.x/pace,baseY=mailHeight(prev,prev.x/pace);
      const travel=space/pace;
      const target=clamp(mailHeight(spot,t),baseY-155*travel,baseY+114*travel);
      spot.base=clamp(spot.base+target-mailHeight(spot,t),ceiling+border,floor-border);
      spot.offset=clamp(target-(spot.base+spot.swing*Math.sin(spot.rate*t+spot.phase)),51-spot.half,spot.half-51)
    }
    height=spot.base;
   }
   return gaps[i];
 }
 const finish=infinite?Infinity:gate(count-1).x+173;
 return {n,infinite,count,target,pace,speed,space,gate,finish,chapter}
}
const center=(g,t)=>g.base+g.swing*Math.sin(g.rate*t+g.phase);
const mailHeight=(g,t)=>center(g,t)+g.offset;
function initial(){
 return {time:0,y:startY,vy:0,x:0,next:0,mail:0,chain:0,best:0,hearts:3,shield:false,
  score:0,started:false,done:'',collected:false,damaged:false,shake:0,wind:0,near:0}
}
const vx=(s,l)=>l.infinite?l.speed+Math.min(126,2.05*s.next):l.speed;
const noop=()=>{};
function tick(s,l,held,send=noop){
 if(s.done||!s.started)return;
 const step=1/hz;
 s.time+=step;s.x+=vx(s,l)*step;
 s.shake=Math.max(0,s.shake-step);s.near=Math.max(0,s.near-step);
 const more=l.infinite||s.next<l.count;
 const g=more?l.gate(s.next):null,delta=g?g.x-s.x:0;
 s.wind=g&&delta<l.space*.79&&delta>47?g.wind:0;
 const goal=(held?-269:201)+s.wind;
 s.vy+=(goal-s.vy)*.081;
 s.y+=s.vy*step;
 if(s.y<ceiling){s.y=ceiling;s.vy=Math.max(0,s.vy)}
 if(s.y>floor){s.y=floor;s.vy=Math.min(0,s.vy)}
 if(g){
  const mid=center(g,s.time),dy=s.y-mid;
  const distance=Math.hypot(delta,dy-g.offset);
  const reach=l.infinite?Math.max(36,59-s.next*.6):Math.max(37,62-l.chapter*5-(l.n%6)*1.35);
  if(!s.collected&&distance<=reach){
    s.collected=true;s.chain++;s.mail++;s.best=Math.max(s.best,s.chain);
    const stamped=g.item==='stamp';
    s.score+=(stamped?200:100)+20*Math.min(s.chain-1,6);
    if(stamped&&s.hearts<3)s.hearts++;
    if(s.chain%4===0)s.shield=true;
    send(stamped?'stamp':s.chain%4===0?'shield':'mail',planeX+delta,mid+g.offset)
  }
  // A gate has separate top and bottom hazards. Its narrowest point
  // coincides with the illustrated cloud / balloon nose.
  const dist=Math.abs(delta),edge=g.half+(dist*.32);
  const closer=g.balloon&&Math.sign(dy)===g.balloon?18:0;
  if(!s.damaged&&dist<36&&Math.abs(dy)>edge-radius-closer){
    s.damaged=true;
    if(s.shield){s.shield=false;send('guard',planeX,s.y)}
    else{s.hearts--;s.shake=.49;s.chain=0;send('hit',planeX,s.y)}
    if(!s.hearts){s.done='storm';return}
  }
  if(delta< -40){
    if(!s.collected){
     s.chain=0;
     if(!s.damaged&&Math.abs(dy)>g.half-36){s.near=.37;s.score+=30;send('near',planeX,s.y)}
    }
    s.score+=25;s.next++;s.collected=false;s.damaged=false;send('pass')
  }
 }
 if(s.x>=l.finish)s.done=s.mail>=l.target?'win':'short';
}
module.exports={hz,planeX,ceiling,floor,startY,radius,level,initial,center,mailHeight,tick,vx};
