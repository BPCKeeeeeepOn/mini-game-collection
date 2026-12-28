'use strict';
const {rng,clamp,copy}=require('../core/util');
const R=[20,23,26,30,34,39,44,50,56,63,72,24];
const names=['樱桃','蓝莓','草莓','柠檬','奇异果','甜橙','蜜桃','蜜瓜','菠萝','西瓜','火龙果','彩虹糖'];
const left=32,right=400,floor=692,line=249,dropY=192,rate=100;
const requests=[[3],[4],[4,3],[5],[4,4],[5,4], [5],[5,3],[5,4],[6],[5,5],[6,4],
 [4,5,3],[6,5],[5,6],[7],[6,6],[7,5], [6,5],[7],[6,7],[7,7],[8],[8,5],
 [7,6],[8,6],[7,8],[8,8],[9],[9,7]];
function level(n,adjust){
 const inf=n>=30,chapter=inf?3:Math.floor(n/6);
 const pack=inf?[]:requests[n].slice();
 const deck=n===0?[0,0,1,2]:n===1?[1,0,2,0,1,2,1]:[];
 const pool=[[0,1,1,2,2],[0,1,1,2,2,3,3],[0,1,2,2,3,3,3],[0,1,2,2,3,3,4],[0,1,2,3,3,4,4,4]][chapter];
 const offsets=require('./jelly.seeds.json');
 const seed=139021+n*1633+(adjust??offsets[n]??0)*17239,random=rng(seed);
 for(let j=deck.length;j<180;j++){
  const tier=pool[Math.floor(random()*pool.length)];
  deck.push((chapter>=3&&(j+2)%(chapter===4?12:16)===0)?11:Math.min(tier,Math.min(11,...pack)-1));
 }
 let start=n===0?[]:n===1?[0,2,1]:n===2?[1,2,0,1]:Array.from({length:4+n%3},(_,j)=>(j*3+n+(j===3?2:0))%4);
 start=start.map((t,i)=>Math.min(t,Math.min(11,...pack)-1));
 for(let i=1;i<start.length;i++)if(start[i-1]===start[i])start[i]=(start[i]+1)%3;
 const ice=inf?0:n<6?0:n<12?1:n<18?1+(n%2):n<24?2:(n%2)+2;
 const frozen=[1,start.length-1,0].slice(0,ice);
 return {n,inf,pack,deck,start,frozen,chapter,budget:inf?Infinity:require('./jelly.budgets.json')[n]};
}
function ball(s,k,x,y,frozen=false){
 const id=s.uid++;return {id,k,x,y,vx:0,vy:0,a:0,spin:0,ice:frozen,age:0,hit:0};
}
function initial(l){
 const s={uid:0,balls:[],score:0,orders:l.pack.map(()=>false),idx:0,choice:l.deck[0],ahead:l.deck[1],drops:0,
  swaps:l.inf?3:1+Number(l.n>=6),shakes:1,combo:0,topCombo:0,busy:0,rest:0,tilt:0,largest:0,done:''};
 for(let i=0;i<l.start.length;i++){
   const k=l.start[i],x=left+(right-left)*(i+.5)/l.start.length;
   s.balls.push(ball(s,k,x,floor-R[k],l.frozen.includes(i)));
 }
 return s
}
const queue=(l,i)=>l.deck[i%l.deck.length];
const target=s=>s.orders.filter(Boolean).length;
function swap(s){if(s.swaps<=0||s.busy||s.done||s.choice===s.ahead)return false;const t=s.choice;s.choice=s.ahead;s.ahead=t;s.swaps--;return true}
function begin(s,l,command){
 if(s.busy||s.done)return false;
 if(command==='shake'){
  if(!s.shakes||!s.balls.length)return false;
  s.shakes--;s.tilt=1;
  for(const b of s.balls){b.vx=Math.sin(b.id*93.37+s.drops*3.03)*171;b.vy=-143-Math.cos(b.id*4.82)*53}
 }else{
  if(!Number.isFinite(command))return false;
  const r=R[s.choice];
  const b=ball(s,s.choice,clamp(command,left+r,right-r),dropY);b.vy=34;
  s.balls.push(b);s.drops++;s.idx++;
  s.choice=s.ahead;s.ahead=queue(l,s.idx+1);s.tilt=0;
 }
 s.busy=1;s.rest=0;s.combo=0;
 return true
}
function matched(a,b){return a.k===b.k||a.k===11||b.k===11}
function combine(s,l,i,j,send){
 const a=s.balls[i],b=s.balls[j];
 const k=a.k===11?b.k===11?5:b.k+1:a.k+1;
 const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
 let found=-1;
 for(let h=0;h<s.orders.length;h++)if(l.pack[h]===k&&!s.orders[h]){found=h;break}
 s.balls.splice(i,1);s.balls.splice(j,1); // i > j
 s.combo++;s.topCombo=Math.max(s.topCombo,s.combo);s.largest=Math.max(k,s.largest);
 const value=10*(1<<Math.min(10,k-1))*Math.min(5,s.combo);
 s.score+=value;
 if(found!==-1)s.orders[found]=true;
 else if(k<=10){
  const q=ball(s,k,clamp(x,left+R[k],right-R[k]),Math.min(floor-R[k],y));
  q.vx=(a.vx+b.vx)*.32;q.vy=-41;q.hit=1;q.a=(a.a+b.a)*.2;s.balls.push(q);
 }
 for(const q of s.balls)if(q.ice&&(q.x-x)**2+(q.y-y)**2<(R[q.k]+R[k]+72)**2){
   q.ice=false;send('melt',q.x,q.y);
 }
 if(s.combo===3)s.shakes=Math.min(3,s.shakes+1);
 if(l.inf&&s.combo===4)s.swaps=Math.min(4,s.swaps+1);
 send(found!==-1?'order':'merge',x,y,k,s.combo,value);
}
function edges(b,r){
 if(b.x<left+r){b.x=left+r;if(b.vx<0)b.vx*=-.25}
 if(b.x>right-r){b.x=right-r;if(b.vx>0)b.vx*=-.25}
 if(b.y>floor-r){
  b.y=floor-r;if(b.vy>0)b.vy=b.vy>80?-b.vy*.17:0;b.vx*=.94;
 }
}
// When a pile sleeps, solve the tiny contact errors left by the impulse
// iterations. New matching contacts must still trigger real merges.
function settlePile(s,l,send){
 const q=s.balls;
 for(let pass=0;pass<220;pass++){
  let error=0;
  for(let i=q.length-1;i>0;i--)for(let j=i-1;j>=0;j--){
   const a=q[i],b=q[j],ar=R[a.k],br=R[b.k],dx=b.x-a.x,dy=b.y-a.y,r=ar+br;
   if(Math.abs(dx)>r+.18||Math.abs(dy)>r+.18)continue;
   const distance=Math.sqrt(dx*dx+dy*dy);
   if(distance<=r+.18&&!a.ice&&!b.ice&&matched(a,b)){
     combine(s,l,i,j,send);s.rest=0;return false
   }
   const overlap=r-distance;
   if(overlap<=0)continue;
   error=Math.max(error,overlap);
   const nx=distance>1e-6?dx/distance:1,ny=distance>1e-6?dy/distance:0;
   const f=br*br/(ar*ar+br*br),dr=overlap+.005;
   a.x-=nx*dr*f;a.y-=ny*dr*f;b.x+=nx*dr*(1-f);b.y+=ny*dr*(1-f);
   edges(a,ar);edges(b,br)
  }
  if(error<.009)return true;
 }
 // Near a jam the iterative solve can converge slowly. Finish resolving
 // residual penetrations against lower supports without changing any radius.
 const settled=[];
 for(const b of q.slice().sort((x,y)=>y.y-x.y)){
  for(const o of settled){
    const dx=o.x-b.x,r=R[o.k]+R[b.k];
    if(Math.abs(dx)<r)b.y=Math.min(b.y,o.y-Math.sqrt(r*r-dx*dx))
  }
  settled.push(b)
 }
 for(let i=q.length-1;i>0;i--)for(let j=i-1;j>=0;j--){
   const u=q[i],v=q[j];
   if(!u.ice&&!v.ice&&matched(u,v)&&Math.hypot(u.x-v.x,u.y-v.y)<=R[u.k]+R[v.k]+.18){
    combine(s,l,i,j,send);s.rest=0;return false
   }
 }
 return true
}
const noop=()=>{};
function tick(s,l,send=noop){
 if(!s.busy)return;
 const dt=1/rate,q=s.balls,t=s.busy++;
 let hit=false;
 for(const b of q){
  b.ox=b.x;b.oy=b.y;
  b.age++;b.hit=Math.max(0,b.hit-.06);
  b.vy=Math.min(675,b.vy+1100*dt);
  if(s.tilt&&t<58)b.vx+=Math.cos(t*.22)*20*(1-t/58);
  b.vx*=t<154?.993:t<208?.946:.86;b.x+=b.vx*dt;b.y+=b.vy*dt;
  b.a=clamp((b.a+b.vx*dt/R[b.k]*.49)*.979,-.39,.39);
  if(b.y>floor-R[b.k]&&b.vy>190){send('touch',b.x,b.y,b.k);b.hit=.7}
  edges(b,R[b.k]);
 }
 for(let p=0;p<6;p++){
  let maxPen=0;
  for(let i=q.length-1;i>0;i--)for(let j=i-1;j>=0;j--){
   const a=q[i],b=q[j],ar=R[a.k],br=R[b.k],dx=b.x-a.x,dy=b.y-a.y,min=ar+br;
   if(Math.abs(dx)>min+.18||Math.abs(dy)>min+.18)continue;
   const dd=dx*dx+dy*dy;if(dd>(min+.18)**2)continue;
   const d=Math.sqrt(dd),nx=d>.0001?dx/d:1,ny=d>.0001?dy/d:0;
   const vn=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
   if(vn<-134){
    for(const h of [a,b])if(h.ice){h.ice=false;send('melt',h.x,h.y)}
    a.hit=b.hit=.72;
    if(!hit){send('touch',a.x,a.y);hit=true}
   }
   if(!a.ice&&!b.ice&&matched(a,b)&&a.age>5&&b.age>5){
     combine(s,l,i,j,send);s.rest=0;return;
   }
   if(d>=min)continue;
   const fract=br*br/(ar*ar+br*br),push=min-d+.003;
   maxPen=Math.max(maxPen,push);
   a.x-=nx*push*fract;a.y-=ny*push*fract;b.x+=nx*push*(1-fract);b.y+=ny*push*(1-fract);
   if(vn<0){
    const force=-vn*(vn<-100?1.19:1);
    a.vx-=nx*fract*force;a.vy-=ny*fract*force;b.vx+=nx*(1-fract)*force;b.vy+=ny*(1-fract)*force;
   }
   edges(a,ar);edges(b,br)
  }
  if(maxPen<.04)break;
 }
 let slow=true;
 for(const b of q){
   if(b.ice&&b.y<line)b.ice=false;
   if(Math.abs(b.vy)<18)b.vx*=.94;
   if(Math.abs(b.x-b.ox)>.17||Math.abs(b.y-b.oy)>.17||b.age<10||Math.abs(b.vy)>185)slow=false;
 }
 s.rest=slow?s.rest+1:0;
 if((t>36&&s.rest>=8||t>305)&&settlePile(s,l,send)){
   for(const b of q){b.vx=0;b.vy=0;b.hit=0;b.ox=b.x;b.oy=b.y}
   s.busy=0;s.rest=0;s.tilt=0;
   if(!l.inf&&s.orders.every(Boolean))s.done='win';
   else if(q.some(b=>b.y-R[b.k]<line-1))s.done='over';
   else if(!l.inf&&s.drops>=l.budget)s.done='empty';
 }
}
function sim(s,l,cmd){
 const t=copy(s);if(!begin(t,l,cmd))return null;
 while(t.busy)tick(t,l);
 return t
}
module.exports={R,names,left,right,floor,line,dropY,rate,level,initial,begin,swap,tick,sim,requests,target};
