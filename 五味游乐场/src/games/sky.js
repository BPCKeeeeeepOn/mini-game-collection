'use strict';
const S=require('./sky.logic');
const {clamp,lerp,TAU,remap,ease}=require('../core/util');
const {planeX,ceiling,floor,startY,hz,center}=S;
const meta={id:'sky',title:'云朵邮差',play:'起飞送信',extra:'无尽航线',mascot:0,
 chapters:['晨光小镇','流云群岛','季风海峡','热气球港','晚霞灯塔'],tag:'踏着风，把每封信送到云的另一端',cheer:'邮件送达',unit:' 分',
 tips:[['按住上升，松开滑翔','按住屏幕的任意空白处就能爬升。','轻点几下，能把飞机稳在合适的高度。'],['穿过云隙，收集信件','带够指定封数飞到邮局。碰到雷云或','热气球损失一颗心，金邮票能补一颗。'],['连收四封，获得护盾','护盾挡一次撞击。遇到侧边的风向线，','提前按住或松手，抵消气流的推力。']],
 starRule:'收齐全部邮件，满血送达可获三星'};
function create(a,n,stored){
 const l=S.level(n),s=stored||S.initial();
 if(!Number.isFinite(s.y)||!Number.isFinite(s.x)||!Number.isInteger(s.next)||s.next<0||s.next>1e6||s.done||s.hearts<1||s.hearts>3)throw Error('invalid sky save');
 const {p,fx,ui:u}=a,c=p.c;
 let held=false,elapsed=0,arriving=0,stalled=s.started,wing=0,blips=[];
 function press(){
  if(s.done||held)return;
  if(!s.started||stalled){s.started=true;stalled=false;a.sound('swoosh');a.save()}
  held=true;wing=.15
 }
 function release(){held=false}
 function cancel(){release();if(s.started&&!s.done)stalled=true}
 function onEvent(k,x,y){
  if(k==='pass'){a.save();return}
  if(k==='hit'){a.sound('bump');fx.hit(.9);fx.spawn(x,y,['#ff5940','#ffd383','#fff'],1.1);fx.number('−1',x,y-35,'#ffbec1',19);return}
  if(k==='near'){a.sound('slide',.6);fx.number('擦云 +30',x+39,y-35,'#ffec67',16);return}
  if(k==='guard'){fx.spawn(x,y,['#d4faff','#36a3f5'],1.55);a.sound('ping');fx.number('护盾抵消',x,y-35,'#a7ffff',17);return}
  fx.spawn(x,y,['#fff5b4','#ffb750','#fffdf6'],.8);a.sound(k==='stamp'?'good':s.chain>=3?'chain':'ping',.78);
  if(k==='stamp')fx.number('金邮票',x,y-32,'#fff4ad',16);
  else if(k==='shield')fx.number('护盾就绪',x,y-36,'#c2fbff',17);
  else if(s.chain>=2)fx.number(s.chain+' 连收',x,y-30,'#fff7ad',16);
  if(!a.calm)blips.push({x,y,t:0,k:k==='stamp'?2:1});
 }
 function visuals(dt){
  wing=Math.max(0,wing-dt);
  for(const b of blips)b.t+=dt*1.95;
  blips=blips.filter(b=>b.t<1);
 }
 function step(dt){
  visuals(dt);if(stalled||!s.started||s.done)return;
  elapsed+=dt*hz;
  while(elapsed>=1&&!s.done){S.tick(s,l,held,onEvent);elapsed--}
  if(s.done){
   const won=s.done==='win',crash=s.done==='storm';
   arriving=.001;
   a.finish({won,score:s.score,stars:s.mail===l.count&&s.hearts===3?3:s.mail>=Math.ceil(l.count*.83)?2:1,wait:crash?.58:1.03,
    line:won?'投递 '+s.mail+' 封   ·   '+s.score+' 分':l.infinite?'共飞过 '+s.next+' 片云隙':crash?'遇上雷暴了':'还差 '+(l.target-s.mail)+' 封信',
    detail:won?'最高连续收信 '+s.best+' 封':crash?'短按调整高度，尽量对准信封飞。':'沿着白色航线飞，收够信件再降落。'})
  }
 }
 function puff(x,y,w,h,flip=0){
  p.img(4,x,y,w,h,flip,true)
 }
 function gate(g,t){
   const x=planeX+g.x-s.x,cy=center(g,s.time),upper=cy-g.half,lower=cy+g.half;
   for(const dir of [-1,1]){
    const edge=dir<0?upper:lower,ball=g.balloon===dir;
    const length=dir===-1?edge-96:720-edge;
    const warning=x>48&&x<185;
    if(ball){
      p.img(4,x-6,edge+dir*(length-5),146,136);
      p.img(5,x,edge+dir*39,102,119,.06*Math.sin(t*2+g.i),true);
    }else{
      const height=Math.max(244,length+44);
      p.img(dir===1?9:10,x,edge+dir*height*.5,127,height,0,true);
      if(!a.calm&&g.topBot)p.sparkle(x+28,edge+dir*18,5+3*Math.sin(t*4),'#ffed67');
    }
    if(warning){p.sparkle(x+7,edge-dir*(ball?19:2),6.6,'#fff09a')}
   }
   if(g.wind){
    const dx=x-l.space*.52,dy=(g.wind>0?1:-1);
    for(let i=0;i<3;i++){
      const h=cy-62+((t*91+i*36)%124)*(a.calm?0:dy)+(dy<0?128:0);
      p.arrow(dx+i*8,h,dx+i*8,h+23*dy,'#d6f9ffbe',.73)
    }
   }
   if(g.i>=s.next&&(g.i!==s.next||!s.collected)){
    const z=1+.054*Math.sin(t*3+g.i),mailY=cy+g.offset;
    p.glow(x,mailY,48,'#ffe680dd');
    p.disk(x,mailY,32*z,'#fff2be42','#fff6cdca',1.2);
    p.img(g.item==='mail'?1:2,x,mailY,52*z,50*z,Math.sin(t*2+g.i)*.12);
    p.sparkle(x+22,mailY-16,6,'#fff5a8');
   }
 }
 function paint(t){
  if(a.calm)t=0;
  const offset=s.x;
  if(l.chapter){
   const hues=['','#51499d24','#0aafb22b','#fa804641','#64174c56'];
   p.fill(0,0,432,864,p.vert(0,784,hues[l.chapter],'#ffd9ae15',hues[l.chapter]));
  }
  const percent=l.infinite?s.next%10/10:Math.min(1,s.x/l.finish);
  for(let i=0;i<4;i++){
    const x=570-((offset*.2+i*210+15)%856);
    p.alpha(.8);p.img(6+i%2,x,624+(i%2)*42,162,151);p.end();
  }
  p.clip(0,105,432,635,8);
  for(let k=0;k<5;k++)puff(576-((offset*.45+k*174+12)%861),703+12*Math.sin(k*5.4),246,132);
  const begin=Math.max(0,s.next-1);
  for(let i=begin;i<s.next+4&&(l.infinite||i<l.count);i++){
    const g=l.gate(i),px=planeX+g.x-offset;
    if(px>590)break;
    const prev=i===0?null:l.gate(i-1),x0=prev?px-l.space:planeX-offset,y0=prev?S.mailHeight(prev,s.time):startY;
    const y1=S.mailHeight(g,s.time);
    if(px<-55)continue;
    for(let d=30;d<px-x0-22;d+=19){
      const z=d/(px-x0),x=x0+d;if(x<planeX-25)continue;
      p.disk(x,lerp(y0,y1,z*z*(3-2*z)),3.1,'#fffbdaef','#7751343d',.95);
    }
    gate(g,t)
  }
  const dest=l.finish-offset+planeX;
  if(!l.infinite&&dest<555)p.img(8,dest+56,493,207,218);
  p.end();
  const well=s.done&&s.done!=='storm',end=well?ease(arriving/.89):0;
  let py=lerp(s.y,403,end)+(s.started?0:Math.sin(t*2.6)*6),px=planeX+end*55;
  if(s.done==='storm')py+=98*arriving*arriving;
  const tilt=clamp(s.vy*.00115,-.32,.24)*(1-end)+(s.done==='storm'?arriving*.88:0);
  if(s.shield){
   p.glow(px,py,69,'#9fffffbf');p.disk(px,py,46,'#52e5fe40','#bfffff',2.9);
  }
  if(s.started&&!stalled&&!a.calm)for(let i=0;i<7;i++){
    const f=((timeRoll(t)+i/7)%1),d=30+f*70;
    p.disk(px-d,py+8-tilt*d+Math.sin(i*4.4+t*4)*3,(1-f)*5,held?'#fff4cacf':'#ffffffad')
  }
  p.tr(px,py,tilt,1+wing*.19);
  if(s.shake>0&&!a.calm)p.alpha(.62);
  p.img(0,0,0,94,76);
  p.oval(40,6,4.4,13.5+3*Math.sin(t*37),'#fffde36c','#fefbdcbb',.94);
  if(s.shake>0&&!a.calm)p.end();
  p.end();
  // Air mail counter, route completion and fuel.
  p.fill(0,72,432,73,p.vert(72,73,'#7bcafa19','#7bcafa7a','#65c0ef00'));
  u.plaque(216,97,391,44,'#143d6cea');
  p.img(1,48,96,32,30);
  p.text(l.infinite?s.mail+' 封':s.mail+' / '+l.target,102,97,18,'#fff7d5',800,'center',73);
  p.text(s.score+' 分',211,97,17,'#fff7d5',700,'center',125);
  for(let j=0;j<3;j++)p.icon('heart',315+j*29,96,22,j<s.hearts?'#ff8074':'#58718c');
  u.bar(33,128,366,7,percent,'#ffcf58');
  if(!s.started||stalled){
    const y=s.y>300?188:527;
    p.box(25,y,290,80,22,'#18375fda','#fff4b685',1.3);
    p.text(stalled?'按住继续飞行':l.infinite?'看看能飞过多少片云隙':'把 '+l.target+' 封信送到邮局',170,y+25,19,'#fff6cb');
    p.text('按住升高，松开下降，穿过云隙',170,y+55,14.8,'#fff');
  }
  for(const b of blips){const z=b.t*b.t;p.img(b.k,lerp(b.x,45,z),lerp(b.y,93,z),42-12*z,39-12*z,b.t*.4)}
  const current=l.infinite||s.next<l.count?l.gate(s.next):null;
  let line=s.shield?'护盾飞行   ·   可抵挡一次撞击':s.wind? (s.wind>0?'下沉气流，提早爬升':'上升气流，稍早松手'):l.infinite?'已穿过 '+s.next+' 片云隙   ·   连收 '+s.chain+' 封':
   s.mail>=l.target?'邮件收齐，安全飞抵邮局':'前方还剩 '+(l.count-s.next)+' 封   ·   连收 '+s.chain+' 封';
  if(!s.started)line=current?.wind?'注意气流方向':'连收 4 封信就有护盾，金邮票补一颗心';
  u.message(line,740,393);
  const y=803+(held?4:0);
  p.box(43,y-28+5,346,58,27,'#874226','#351c1760',1.7);
  p.box(43,y-28,346,58,27,p.vert(y-28,60,held?'#7ae7eb':'#fff5a1',held?'#229cc3':'#fb9c27'),'#8f451b',1.5);
  p.box(46,y-25,340,52,24,null,'#fffacfbc',1.5);
  p.icon('arrow',90,y,24,'#5f351d',!s.started||held?-TAU/4:TAU/4);
  p.text(held?'正在爬升   ·   松开下降':s.started&&!stalled?'按住爬升   ·   松开下降':'按住屏幕起飞',221,y,20,'#492c28',800,'center',250);
  p.img(1,349,y,34,28,-.22);
 }
 const timeRoll=t=>t*1.41;
 return {step,paint,down:press,up:release,cancel,resume(){held=false;if(s.started)stalled=true},action(){},key(k,on,repeat){if((k===' '||k==='ArrowUp')&&!repeat){if(on)press();else release()}},
  celebrate(dt){arriving+=dt;visuals(dt)},live:()=>s.started&&!stalled,
  save:()=>s,status:()=>({text:'收信 '+s.mail+' 封，体力 '+s.hearts+'，'+s.score+' 分',mail:s.mail,next:s.next,hearts:s.hearts,active:s.started&&!stalled&&!s.done,score:s.score})}
}
module.exports={meta,create};
