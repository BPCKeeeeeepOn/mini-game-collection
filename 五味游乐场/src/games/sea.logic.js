'use strict';
const {clamp,copy,rng,shuffle}=require('../core/util');
const left=13,right=419,top=141,D=58,limitY=669,origin=712,radius=6,ticks=120,speed=685;
const oxygen=[8,6,5,5,6,6,5,6,7,6,7,7,7,8,9,8,8,9,8,9,10,10,11,11,10,11,11,12,12,12];
const tip=['小河豚','章鱼','蓝泡鱼','横扫蟹','电水母','深海大王'];
const square=(v)=>v*v;
const xy=(col,row,big=false)=>[left+D*(col+(big?1:.5)),top+D*(row+(big?1:.5))];
function wave(n,index,seed=0){
 const rnd=rng(17058+index*37657+(n+13)*36191+seed*13271);
 let diff=n===30?Math.min(30,4+Math.floor(index*.77)):n;
 const slots=shuffle([0,1,2,3,4,5,6],rnd);
 const amount=Math.min(6,2+(rnd()>.45?1:0)+(diff>=3?1:0)+(diff>=11?1:0)+(diff>=22&&rnd()>.5?1:0));
 return slots.slice(0,amount).map((x,j)=>{
  const r=rnd(),k=j===0&&index%3===1?2:j===1&&index%2===0&&diff>=3?3:j===2&&index%3===2&&diff>=6?4:r<.27?1:0;
  const hp=(k===2?1:k===3||k===4?2:1+Math.floor(rnd()*(1.8+diff*.21))+(k===1?1:0));
  const ice=diff>=12&&k!==2&&rnd()<.11+.005*diff?2:0;
  return [x,k,hp,ice];
 })
}
function level(n,seed){
 const infinite=n===30,stage=n+1;
 if(seed==null)seed=require('./sea.seeds.json')[n]||0;
 const boss=!infinite&&stage%6===0;
 const depth=n===0?2:n<4?3:4;
 const count=infinite?4:depth+Math.min(8,Math.floor(n*.3));
 const lines=[];
 for(let i=0;i<count;i++)lines.push(wave(n,i,seed));
 if(n===0){lines[0]=[[1,0,1,0],[3,2,1,0],[5,0,1,0]];lines[1]=[[2,1,2,0],[4,1,2,0]]}
 if(n===1){lines[0]=[[1,0,2,0],[3,2,1,0],[4,1,3,0]];lines[1]=[[0,0,1,0],[2,1,2,0],[3,0,3,0],[6,0,2,0]];lines[2]=[[1,0,2,0],[4,1,3,0],[5,0,2,0]]}
 if(boss||infinite){
  const col=2+(stage%12?0:1);
  lines[0]=lines[0].filter(e=>e[0]!==col&&e[0]!==col+1);
  lines[1]=lines[1].filter(e=>e[0]!==col&&e[0]!==col+1);
  lines[1].push([col,5,Math.floor((infinite?5:stage)*.81)+8,0])
 }
 const balls=5+Math.floor(Math.min(n,24)*.22);
 return {n,seed,boss,depth,lines,infinite,balls,budget:oxygen[n]||Infinity}
}
function add(s,l,id,row){
 const line=l.lines[id]||wave(30,id,0);
 for(const [col,k,hp,ice] of line){
  const [x,y]=xy(col,row,k===5);
  s.mobs.push({id:s.uid++,k,x,y,r:k===5?51:25,row,hp,ice,hurt:0});
 }
}
function initial(l){
 const s={uid:0,balls:[],mobs:[],pearls:l.balls,remaining:0,from:216,landing:null,round:0,feed:l.depth,
  score:0,combo:0,best:0,ice:l.n<6?1:2,active:false,freeze:false,delay:0,done:'',next:0};
 for(let i=0;i<l.depth;i++)add(s,l,i,l.depth-1-i+(l.n===0?2:l.n<3?1:0));
 return s
}
function aim(x,y,from){
 return clamp(Math.atan2(x-from,Math.max(23,origin-y)),-1.251,1.251)
}
function shoot(s,angle){
 if(s.done||s.active||!Number.isFinite(angle))return false;
 s.angle=clamp(angle,-1.251,1.251);s.round++;s.combo=0;s.landing=null;
 s.remaining=s.pearls;s.active=true;s.delay=0;s.clock=0;return true;
}
function clear(s,l,emit){
 s.active=false;s.remaining=0;s.balls=[];s.from=clamp(s.landing??s.from,left+16,right-16);
 if(!s.mobs.length&&s.feed>=l.lines.length&&!l.infinite){s.done='win';return}
 if(!s.freeze||!s.mobs.length){
   for(const q of s.mobs){q.row++;q.y+=D}
   if(s.feed<l.lines.length||l.infinite){add(s,l,s.feed++,0)}
   emit('descend');
 }
 s.freeze=false;
 if(s.mobs.some(m=>m.y+m.r>limitY))s.done='lost';
 else if(s.round>=l.budget)s.done='air';
}
function damage(s,m,v,emit){
 if(m.dead)return;
 if(m.ice){m.ice=Math.max(0,m.ice-v);m.hurt=1;emit('ice',m);return}
 m.hp-=v;m.hurt=1;s.score+=5* Math.min(v,Math.max(0,m.hp+v));
 if(m.hp>0){emit('impact',m);return}
 m.dead=true;s.combo++;s.best=Math.max(s.best,s.combo);
 s.score+=(m.k===5?250:30)+10*(s.combo-1);
 if(m.k===2)s.pearls=Math.min(32,s.pearls+2);
 emit('pop',m);
 if(m.k===3||m.k===4){
   for(const o of s.mobs)if(!o.dead&&(m.k===3?Math.abs(m.y-o.y)<=D*.65:square(m.x-o.x)+square(m.y-o.y)<square(D*1.65))){
    damage(s,o,m.k===3?4:6,emit)
   }
 }
}
const noop=()=>{};
function tick(s,l,emit=noop){
 if(!s.active||s.done)return;
 s.clock++;
 if(s.remaining>0&&s.delay--<=0){
    s.balls.push({x:s.from,y:origin,vx:speed*Math.sin(s.angle),vy:-speed*Math.cos(s.angle),age:0});
    s.remaining--;s.delay=6;
 }
 for(const m of s.mobs)m.hurt=Math.max(0,m.hurt-.085);
 for(let z=s.balls.length-1;z>=0;z--){
   const b=s.balls[z];b.age++;
   if(b.age>ticks*4.2){b.vy=770;b.vx*=.91}
   b.x+=b.vx/ticks;b.y+=b.vy/ticks;
   if(b.x<left+radius){b.x=2*(left+radius)-b.x;b.vx=Math.abs(b.vx)}
   if(b.x>right-radius){b.x=2*(right-radius)-b.x;b.vx=-Math.abs(b.vx)}
   if(b.y<top+radius){b.y=2*(top+radius)-b.y;b.vy=Math.abs(b.vy)}
   if(b.y>=origin&&b.vy>0){
    if(s.landing===null)s.landing=b.x;s.balls.splice(z,1);continue;
   }
   if(b.age>ticks*4.2)continue;
   for(const m of s.mobs){
    if(m.dead||Math.abs(m.y-b.y)>m.r+radius||Math.abs(m.x-b.x)>m.r+radius)continue;
    const dx=b.x-m.x,dy=b.y-m.y,dd=dx*dx+dy*dy,r=m.r+radius;
    if(dd>r*r)continue;
    const d=Math.sqrt(dd)||.001,nx=dx/d,ny=dy/d,dot=b.vx*nx+b.vy*ny;
    b.x=m.x+nx*(r+.1);b.y=m.y+ny*(r+.1);
    if(dot>=0)continue;
    b.vx-=2*dot*nx;b.vy-=2*dot*ny;
    if(Math.abs(b.vy)<54){b.vy=b.vy<0?-54:54;b.vx=(b.vx<0?-1:1)*Math.sqrt(speed*speed-54*54)}
    damage(s,m,1,emit);break;
   }
 }
 s.mobs=s.mobs.filter(b=>!b.dead);
 if(!s.mobs.length||s.clock>ticks*8||!s.remaining&&!s.balls.length)clear(s,l,emit)
}
function preview(s,angle){
 // First arc is sampled by the same speed and wall reflection as the shot.
 const pts=[];let x=s.from,y=origin,dx=speed*Math.sin(angle)/ticks,dy=-speed*Math.cos(angle)/ticks;
 let hit=null;
 for(let i=0;i<300;i++){
   x+=dx;y+=dy;
   if(x<left+radius){x=2*(left+radius)-x;dx=-dx}
   if(x>right-radius){x=2*(right-radius)-x;dx=-dx}
   if(y<top+radius)break;
   hit=s.mobs.find(m=>square(m.x-x)+square(m.y-y)<=square(m.r+radius));
   if(i%3===0)pts.push([x,y]);if(hit)break;
 }
 return {pts,x,y,hit}
}
function simulate(s,l,angle,freeze=false){
 const next=copy(s);
 if(freeze&&!next.freeze&&next.ice>0){next.ice--;next.freeze=true}
 shoot(next,angle);while(next.active)tick(next,l);
 return next
}
module.exports={level,initial,tick,aim,shoot,preview,simulate,tip,left,right,top,D,limitY,origin,radius,ticks,speed};
