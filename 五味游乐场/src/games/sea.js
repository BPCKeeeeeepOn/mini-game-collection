'use strict';
const S=require('./sea.logic');
const {clamp,lerp,ease,copy,TAU}=require('../core/util');
const {left,right,top,D,origin,limitY,radius}=S;
const meta={id:'sea',title:'海底弹弹团',play:'发射珍珠',extra:'无尽深潜',mascot:0,
 chapters:['浅滩派对','珊瑚迷宫','冰蓝海沟','海底风暴','巨兽王国'],tag:'借一次反弹，清掉一整群',cheer:'海域清空啦',unit:' 分',
 tips:[['按住瞄准，松开发射','在海面拖动，看虚线选择角度。珍珠可','以碰壁反弹，第一颗落点是下次起点。'],['在轮数用完前清场','每轮鱼群下沉一格，定潮能阻止一次。','别碰红线。冰壳先挡两次攻击。'],['利用连锁','蓝鱼增加两颗珍珠，螃蟹横扫一排，','水母炸开周围。每六关有一头巨兽。']],
 starRule:'在建议轮数内清场且不用撤回可获三星'};
const base=['#ffbd4e','#e8a7ff','#70edff','#ff8454','#78ffe1','#fbd66b'];
function create(a,n,stored){
 const l=S.level(n),par=Math.max(3,l.budget-2);
 let s=stored?.s||S.initial(l),past=stored?.past??null,undos=stored?.undos??2,fast=stored?.fast||false;
 if(!Array.isArray(s.mobs)||s.mobs.length>70||s.mobs.some(m=>!S.tip[m.k]||!Number.isFinite(m.x)||!Number.isFinite(m.y))||!Number.isInteger(s.pearls)||s.pearls>32||s.done||s.balls.length>32)throw Error('invalid sea save');
 let aiming=false,angle=0,pointer=null,drop=0,anim=0,flashes=[],charge=0;
 const {p,ui:u,fx}=a,c=p.c;
 const canUndo=()=>!l.infinite&&past!==null&&undos>0&&!s.active;
 function fire(t){
  if(s.active||s.done)return;
  past=l.infinite?null:copy(s);S.shoot(s,t);aiming=false;drop=0;anim=0;
  a.sound('swoosh');a.save()
 }
 function action(id){
   if(id==='undo'&&canUndo()){
     s=past;past=null;undos--;angle=0;flashes=[];drop=0;anim=0;fx.clear();a.save()
   }
   if(id==='freeze'&&!s.active){
    if(s.freeze){s.freeze=false;s.ice++}
    else if(s.ice>0){s.freeze=true;s.ice--;a.sound('ping');a.toast('本轮定潮，鱼群不会下沉')}
    a.save();
   }
   if(id==='speed'){fast=!fast;a.save()}
 }
 function down(x,y){
  if(s.active||s.done||y<123||y>753)return;
  aiming=true;charge=0;move(x,y)
 }
 function move(x,y){if(aiming){angle=S.aim(x,y,s.from);pointer={x,y}}}
 function up(x,y){if(!aiming)return;move(x,y);aiming=false;pointer=null;if(y<770&&y>105)fire(angle)}
 function onImpact(k,m){
  if(k==='descend'){drop=.29;return}
  if(!m)return;
  if(k==='ice'){
   fx.spawn(m.x,m.y,['#ecffff','#93e8fc','#8ab6fa'],.5);a.sound('touch',.6);return
  }
  if(k==='impact'){a.sound('impact',.6);return}
  const big=m.k===5,col=base[m.k];
  a.sound(m.k===2?'ping':s.combo>2?'chain':'pop',big?1:.8);
  fx.spawn(m.x,m.y,[col,'#ffffff','#c9fcff'],big?2:1);
  fx.spawn(m.x,m.y,['#b3f9ff'],.55,'ring');
  if(big||m.k===3||m.k===4)fx.hit(big?.94:.53);
  if(m.k===3||m.k===4)flashes.push({x:m.x,y:m.y,life:.33,kind:m.k});
  const msg=m.k===2?'珍珠 +2':m.k===5?'巨兽退散':s.combo>=2?s.combo+' 连爆':'';
  if(msg)fx.number(msg,m.x<65?65:m.x>365?365:m.x,m.y-10,'#fff8ac',big?27:18)
 }
 function updateEffects(dt){drop=Math.max(0,drop-dt);for(const f of flashes)f.life-=dt;flashes=flashes.filter(f=>f.life>0)}
 function step(dt){
   updateEffects(dt);if(aiming)charge+=dt;
   if(!s.active)return;
   anim+=dt*S.ticks*(fast?3:1.42);
   while(anim>=1&&s.active){S.tick(s,l,onImpact);anim--}
   if(!s.active){
    angle=0;pointer=null;
    if(s.done){
     const won=s.done==='win',best=s.round<=par&&undos===2;
     a.finish({won,score:s.score,stars:best?3:s.round<=par+1?2:1,line:won?s.round+' 轮清场   ·   '+s.score+' 分':s.done==='air'?'发射轮数用完了':'鱼群碰到警戒线了',
      detail:won?'最高 '+s.best+' 连爆   ·   三星目标 '+par+' 轮':'试试从侧壁反弹，或提前使用定潮。',wait:.74});
    }else a.save()
   }
 }
 function mob(m,t,sel){
   const x=m.x,y=m.y-(a.calm?0:D*(1-ease(1-drop/.29)));
   const r=m.r,scl=a.calm?1:1+.045*Math.sin(t*3+m.id*3)-.13*m.hurt;
   const b=base[m.k];
   p.tr(x,y,0,scl);p.disk(0,0,r+.6,'#1b62a456',sel?'#ffec85':'#bfe9fe80',sel?2.7:1.15);
   p.arc(0,0,r-2,-2.64,-1.82,'#ffffff97',1.45);
   p.shadow('#00225699',4,3);p.img(m.k,0,-1.8,r*2.12,r*2.05,.065*Math.sin(m.id+t*2.28));p.clean();
   if(m.ice){
     p.alpha(.56);p.img(8,0,0,r*2.18,r*2.18);p.end();
     p.disk(r*.7,-r*.72,9,'#dcffff','#0082c3',1.2);
     p.text(m.ice,r*.7,-r*.72+.5,12,'#045887')
   }
   if(m.k===3){
    p.icon('arrow',-22,0,12,'#fff298',Math.PI);p.icon('arrow',22,0,12,'#fff298')
   }
   if(m.k===2){
     p.disk(r*.68,-r*.63,10.2,'#006887','#d8fff5',1.35);
     p.text('+2',r*.68,-r*.63,10.7,'#ffffc6')
   }
   const val=String(m.hp),w=val.length>1?36:24;
   p.box(-w*.5,r*.58-5,w,20,9,'#052452ef',b,1.65);p.text(val,0,r*.58+5.5,15.3,'#fff',800,'center',w-3);p.end()
 }
 function pearl(x,y,r){
   p.disk(x,y,r,p.radial(x-r*.28,y-r*.43,r*1.48,'#ffffff','#f7fbff','#b4e5f3','#9593dc'),'#f6ffff',.94);p.oval(x-r*.33,y-r*.33,r*.28,r*.21,'white')
 }
 function paint(t){
  if(a.calm)t=0;
  const spare=l.lines.length-s.feed;
  u.stats([l.infinite?['深潜轮次',s.round+1]:['剩余目标',s.mobs.length+l.lines.slice(s.feed).reduce((n,b)=>n+b.length,0)],
   ['珍珠','× '+s.pearls],l.infinite?['分数',s.score]:['剩余轮数',Math.max(0,l.budget-s.round)+' / '+l.budget]],102);
  const danger=s.mobs.some(m=>m.y+m.r+D>limitY);
  p.box(9,137,414,536,15,'#0522613d','#99ebffb5',1.4);
  p.line(left,top+10,left,limitY-4,'#98d7ff77',2.4);
  p.line(right,top+10,right,limitY-4,'#98d7ff77',2.4);
  for(let i=0;i<9;i++){
   for(const x of [left-1,right+1]){
    p.disk(x,top+(i+.5)*D,3,'#8ce8ffa8');p.disk(x-.6,top+(i+.5)*D-.5,1.4,'#fff')
   }
  }
  p.clip(9,135,414,597,14);
  const idle=!s.active&&!s.done;
  const pr=idle?S.preview(s,angle):null;
  if(pr){
   const tem=pr.pts;
   for(let i=0;i<tem.length;i++){
    const v=tem[i],r=2.3+.62*Math.cos(t*13-i);
    p.disk(v[0],v[1],r,aiming?'#fff8bd':'#ffffffa5')
   }
   p.disk(pr.x,pr.y,6.7,'#ffffff65','#ffef94',2);
  }
  for(let i=0;i<8;i++){
    const v=i*97.7+t*(11+i);
    p.disk(32+((i*199)%365),672-v%528,2+i%5,'#b5f3ff20','#ffffff63',.79);
  }
  for(const m of s.mobs)mob(m,t,pr?.hit?.id===m.id&&aiming);
  for(const f of flashes){
    p.alpha(f.life*2);
    if(f.kind===3)p.fill(left,f.y-5,right-left,10,'#ffb04c');
    else p.disk(f.x,f.y,100*(1-f.life*2.55),'#90fff844','#a9fff6',4);
    p.end()
  }
  if(n===0&&!s.round&&!aiming){
    p.box(82,460,268,75,20,'#052456bd','#79ddee83',1.35);
    p.text('按住瞄准，松开发射',216,483,19,'#fff5c4');
    p.text('借两侧反弹，清空所有小怪',216,512,15,'#b3edf8',500)
  }
  if(s.freeze){
   for(let i=0;i<7;i++){p.alpha(.8);p.img(8,42+i*58,limitY-9,59,21);p.end()}
  }
  for(let i=0;i<22;i++)p.line(19+i*18.2,limitY,29+i*18.2,limitY,s.freeze?'#adfffc':danger?'#ff6756':'#ffaca6',3.4);
  if(s.landing!=null&&s.active){
    p.oval(s.landing,origin+1,13,6,'#67ffeaaa','#ffffdd',1.1);p.icon('arrow',s.landing,origin-13,18,'#fff49b',-TAU/4)
  }
  for(const b of s.balls){
    if(!a.calm){
     p.line(b.x-b.vx*.028,b.y-b.vy*.028,b.x,b.y,'#baf4ff80',6);p.line(b.x-b.vx*.012,b.y-b.vy*.012,b.x,b.y,'#edffffcc',5)
    }
    pearl(b.x,b.y,radius)
  }
  p.end();
  const xx=clamp(s.from,32,400);
  if(!s.active||s.remaining){
   p.glow(xx,716,45,'#84f2feb9');p.img(6,xx,714,68,69);pearl(s.from,origin,13);
   if(s.active)p.text('×'+s.remaining,xx,733,14,'#fff5b3',800,'center',48,'#03335b',3)
  }
  if(s.active&&s.combo>0){
    const sx=s.from>216?93:338;
    p.text(s.combo+' 连爆',sx,705,22,'#fff38b',800,'center',115,'#01234d',3);
  }
  const info=s.done==='win'?'海域清空！':s.active?'弹珠回到海底后，可进行下一轮':
   s.freeze?'定潮已开启，本轮不会下沉':danger?'注意红线！先处理最下方的小怪':
   l.infinite?'第 '+(s.round+1)+' 轮   ·   最佳 '+a.db.challenge.score:
   (spare?'还有 '+spare+' 排':'最后一批')+'   ·   '+s.score+' 分   ·   三星 '+par+' 轮';
  u.message(info,761,387);
  const items=[['freeze',s.freeze?'取消定潮':'定潮 '+s.ice,'alt','bolt',!!s.active||!s.ice&&!s.freeze,15],['speed',fast?'还原速度':'加速','main','fast',false,15]];
  if(!l.infinite)items.unshift(['undo','撤回 '+undos,'paper','undo',!canUndo(),15]);
  else items.unshift(['again','重开','paper','again']);
  u.bottom(items,819);
 }
 return {paint,down,move,up,step,action,canUndo,cancel(){aiming=false;pointer=null},celebrate:updateEffects,live:()=>s.active||!!drop||aiming,
  key(k,on,repeat){
   if(!on||s.active)return;
   if(k==='ArrowLeft'||k==='ArrowRight')angle=clamp(angle+(k==='ArrowLeft'?-.035:.035),-1.24,1.24);
   if(k===' '&&!repeat)fire(angle);
  },
  save:()=>({s,past,undos,fast}),status:()=>({text:'第 '+s.round+' 轮，'+s.mobs.length+' 个目标在场，'+s.score+' 分',
   pearls:s.pearls,busy:s.active,round:s.round,combo:s.combo,score:s.score,frozen:s.freeze,alive:s.mobs.length})}
}
module.exports={meta,create};
