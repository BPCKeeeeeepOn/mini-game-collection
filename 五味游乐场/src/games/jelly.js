'use strict';
const J=require('./jelly.logic');
const {copy,clamp,TAU,remap}=require('../core/util');
const {R,names,left,right,line,dropY,floor}=J;
const meta={id:'jelly',title:'果冻碰碰杯',play:'开杯营业',extra:'无限续杯',mascot:2,
 chapters:['樱桃汽水','碎冰特调','双味招牌','彩虹糖霜','热带派对'],tag:'松开果冻，看它弹出一串新口味',cheer:'特调完成啦',unit:' 颗',lower:true,
 starRule:'用掉八成果冻前完成订单可获三星',
 tips:[['瞄准再松手','在杯中拖动选位置，松手投下一颗。','两颗同款果冻会合成下一种。'],['做出上方的口味','合成目标后自动装走。果冻停稳时','超过红线，或者用完次数就会失败。'],['摇杯和特殊口味','撞击或附近合成能破冰。彩虹糖可','配任意果冻，三连合成多送一次摇杯。']]};
const colors=['#f63955','#7165cf','#ff5b69','#f7ca22','#99cf4a','#ff901c','#ff9ca0','#73c765','#ffb61a','#329465','#e94276','#92e7fc'];
function create(a,n,stored){
 const l=J.level(n),inf=l.inf;
 let s=stored?.s||J.initial(l),past=stored?.past||[],cursor=stored?.cursor??216;
 if(!Array.isArray(s.balls)||s.balls.length>120||!Number.isInteger(s.idx)||s.idx<0||!Array.isArray(s.orders)||s.orders.length!==l.pack.length||
 s.balls.some(b=>!Number.isFinite(b.x)||!Number.isFinite(b.y)||!R[b.k])||s.done||!Array.isArray(past))throw Error('fruit save');
 let tLeft=0,aim=false,queued=null,burst=[],shiver=0;
 const {p,ui:u,fx}=a,c=p.c;
 const canUndo=()=>!inf&&past.length>0;
 const push=()=>{if(!inf){past.push(copy(s));if(past.length>4)past.shift()}};
 const pos=x=>clamp(x,left+R[s.choice],right-R[s.choice]);
 function start(cmd){
  if(s.busy||s.done)return;
  if(cmd==='shake'&&(!s.shakes||!s.balls.length))return;
  push();
  if(J.begin(s,l,cmd)){
   if(cmd==='shake'){shiver=.54;a.sound('swoosh')}
   else{a.sound('touch');cursor=pos(cmd)}
   a.save()
  }
 }
 function action(id){
   if(id==='undo'&&canUndo()){
    fx.clear();s=past.pop();queued=null;burst=[];aim=false;tLeft=0;a.save()
   }else if(id==='swap'&&!s.busy&&s.swaps&&s.choice!==s.ahead){
     push();J.swap(s);a.save();cursor=pos(cursor);a.sound('ping');
   }else if(id==='shake')start('shake');
   else if(id==='drop')drop(cursor);
 }
 function drop(x){if(s.busy)queued=pos(x);else start(pos(x))}
 function down(x,y){if(y>=142&&y<716){aim=true;cursor=pos(x)}}
 function move(x){if(aim)cursor=pos(x)}
 function up(x,y){
   if(!aim)return;aim=false;
   if(y>110&&y<787){cursor=pos(x);drop(cursor)}
 }
 function hit(kind,x,y,k,num,value){
   if(kind==='touch'){a.sound('impact',.48);return}
   if(kind==='melt'){a.sound('ping');fx.spawn(x,y,['#efffff','#86e7ff','#a5c4ff'],1.1);return}
   if(kind==='order'){a.sound('good');burst.push({x,y,k,t:0});fx.number('装杯成功',x,y-35,'#fff5b2',20)}
   else {a.sound(num>1?'chain':'pop');fx.number((num>1?num+' 连碰  ':'')+'+'+value,x,y-24,'#fff8d9',17+Math.min(6,num))}
   if(num===3)a.toast('三连碰！多一次摇杯',1.25);
   fx.spawn(x,y,[colors[k%12],'#ffffce','#ffb9d0'],num>1?1.25:.85);if(num>1)fx.hit(.52)
 }
 function tickUI(dt){
  for(const item of burst)item.t+=dt*(a.calm?7:1.65);
  burst=burst.filter(o=>o.t<1);
  shiver=Math.max(0,shiver-dt)
 }
 function step(dt){
   tickUI(dt);if(!s.busy)return;
   tLeft+=J.rate*dt*(a.calm?4:1.88);
   while(tLeft>=1&&s.busy){
    J.tick(s,l,hit);tLeft--;
   }
   if(!s.busy){
    tLeft=0;
    if(s.done){
      queued=null;
      if(s.done==='win')a.finish({won:true,stars:s.drops<=Math.floor(l.budget*.8)?3:s.drops<=l.budget-2?2:1,score:s.drops,
        line:'用了 '+s.drops+' 颗   ·   '+s.score+' 分',detail:'本杯最高 '+s.topCombo+' 连碰，配方全部集齐',wait:.91});
      else a.finish({won:false,score:s.score,line:s.done==='over'?'果冻越过了杯口':'这杯的果冻用完了',
       detail:'可以先换果，或用摇杯让底层重新排列。'});
    }else{
      a.save();
      if(queued!=null){const x=queued;queued=null;start(x)}
    }
   }
 }
 function fruit(k,x,y,r,angle=0,hit=0,ice=false){
   const scale=a.calm?1:1+Math.sin(hit*TAU)*.066*hit;
   p.tr(x,y,angle,scale,1/scale);
   p.shadow('#912a413e',3.5,2.4);
   p.img(k,0,k<8?-r*.055:0,r*2.07,r*2.22,0,true);p.clean();
   if(ice){
     p.box(-r,-r,r*2,r*2,r*.45,p.vert(-r,2*r,'#c7ffffd3','#74d9fb75','#acf1ff9f'),'#63a9d8',2.1);
     p.poly([-r*.95,0,-r*.44,-r*.28,-r*.28,-r*.75,r*.16,-r*.31,r*.48,-r*.24],null,'#fcffff',2.4,false);
     p.sparkle(r*.56,r*.37,r*.33,'#fff')
   }
   p.end()
 }
 function paint(t){
  const time=a.calm?0:t;
  const xx=a.calm?0:Math.sin(time*48)*shiver*8;
  const start=n===0&&!s.drops&&!s.busy;
  const high=s.balls.some(b=>b.y-R[b.k]<line+55&&b.y>line&&Math.abs(b.vy)<40);
  // Countertop order strip, remaining supply, and next fruit.
  p.shadow('#9820474a',5,4);p.box(14,77,404,67,22,p.vert(77,67,'#fffdf4','#ffeacb'),'#dd7764',2);p.clean();
  p.line(157,88,157,132,'#e7a483b8',1.3);p.line(279,88,279,132,'#e7a483b8',1.3);
  p.text(inf?'本杯分数':'本杯配方',86,92,13,'#873748');
  if(inf)p.text(s.score,86,120,22,'#ba3057');
  else for(let i=0;i<l.pack.length;i++){
   const cx=86+(i-(l.pack.length-1)/2)*(l.pack.length===3?40:45);
   if(s.orders[i])p.alpha(.48);
   fruit(l.pack[i],cx,119,17);
   if(s.orders[i]){p.end();p.disk(cx+10,123,9.2,'#088774','#fff',1.3);p.icon('ok',cx+10,123,12,'#fff')}
  }
  p.text(inf?'最高纪录':'剩余投放',219,94,13,'#873748');
  p.text(inf?Math.max(s.score,a.db.challenge.score):l.budget-s.drops+' 颗',219,120,22,'#bf345b');
  p.text('下一颗',315,111,14,'#873748');fruit(s.ahead,370,111,21);
  p.tr(xx,0);
  p.shadow('#592e4e45',11,8);
  p.box(23,222,386,480,38,p.vert(226,472,'#fff9e5a6','#d4fff087','#ffd7deae'),'#fbebdb',6);p.clean();
  p.box(26,224,380,475,36,null,'#a35a6787',2);
  p.box(32,230,368,462,28,null,'#ffffffb8',4);
  p.box(37,242,358,443,25,null,'#fff5ec80',1.8);
  p.line(45,291,45,599,'#ffffff7c',6.1);
  for(let i=0;i<5;i++)p.line(377,323+i*64,392,323+i*64,'#8755675b',2);
  p.box(16,211,400,17,8.5,p.vert(211,17,'#fff9ed','#febec5','#eb857c'),'#a65063',1.75);
  // Dotted alarm line is a boundary only after the fruit settles.
  for(let i=0;i<20;i++)p.line(36+i*18.4,line,45+i*18.4,line,high?'#d32f44':'#ea5666ab',high?3:2);
  p.poly([15,line-7,29,line,15,line+7],'#e04256');
  p.poly([417,line-7,403,line,417,line+7],'#e04256');
  const aiming=queued??cursor,rr=R[s.choice];
  if(!s.done&&(!s.busy||aim||queued!=null)){
    let end=floor-rr;
    for(const b of s.balls){const dx=aiming-b.x,q=R[b.k]+rr;if(Math.abs(dx)<q)end=Math.min(end,b.y-Math.sqrt(q*q-dx*dx))}
    if(end>dropY)for(let y=dropY+rr+12;y<end-rr;y+=16)p.disk(aiming,y,aim?3:2.2,aim?'#e96889':'#ad686789');
    if(end>line+rr&&(aim||start)){
     p.alpha(.25);fruit(s.choice,aiming,end,rr);p.end();
     p.disk(aiming,end,rr,null,'#ea6d8c',1.8)
    }
  }
  for(const b of s.balls)fruit(b.k,b.x,b.y,R[b.k],b.a,b.hit,b.ice);
  if(!s.done){
    if(s.busy&&!aim&&queued==null)p.alpha(.52);
    const posX=clamp(aiming,left+rr,right-rr);
    fruit(s.choice,posX,dropY-4+Math.sin(time*3.7)*2,rr);
    if(s.busy&&!aim&&queued==null)p.end();
    if(start){
     for(const sign of [-1,1])p.icon('right',posX+sign*(rr+25+3*Math.sin(time*5)),185,20,'#b3445c',sign<0?Math.PI:0);
    }
  }
  p.end();
  for(const b of burst){
    const v=b.t*b.t;
    fruit(b.k,b.x+(86-b.x)*v,b.y+(117-b.y)*b.t-Math.sin(b.t*Math.PI)*74,Math.max(13,R[b.k]*(1-v)));
  }
  if(start){
   p.box(73,371,286,134,30,'#fffbf2cb','#ffffffd9',2);
   p.text('同款碰在一起，就能升级',216,396,17,'#963244');
   for(let i=0;i<4;i++){
    const x=117+i*66;fruit(i,x,455,21+i*1.7,Math.sin(time*2+i)*.08);
    if(i<3)p.icon('right',x+33,455,15,'#b84b58');
   }
  }
  let msg=queued!=null?'已接住下一颗，等这次连碰结束':start?'拖动选落点，松开投下一颗':high?'越过红线会溢出，试试摇杯':
   s.balls.some(b=>b.ice)?'直接撞击冰块，或在旁边合成果冻':s.choice===11?'彩虹糖可以和任意果冻合并':
   inf?'最高 '+s.topCombo+' 连碰   ·   做出更大的果冻！':'合成 '+l.pack.filter((k,i)=>!s.orders[i]).map(k=>names[k]).join('、')+'   ·   '+s.score+' 分';
  // The recipe strip stays visible even when the glass fills to the rim.
  const last=inf?10:Math.max(3,...l.pack);
  const step=Math.min(50,361/last),half=step*last*.5;
  p.box(15,704,402,37,16,'#fff6f1ed','#f29090',1.2);
  for(let k=0;k<=last;k++){
    const x=216-half+step*k;
    const goal=l.pack.some((v,i)=>v===k&&!s.orders[i]);
    if(goal)p.disk(x,722,16,'#ffdd60','#eb6237',1.8);
    fruit(k,x,722,goal?13:11.7);
    if(k<last)p.icon('right',x+step*.5,722,10.2,'#ab5161');
  }
  if(s.done==='win')msg='配方集齐！';
  u.message(msg,765,388);
  const btns=[['swap','换果 '+s.swaps,'alt','swap',s.busy||!s.swaps||s.choice===s.ahead,15],
    ['shake','摇杯 '+s.shakes,'main','bolt',s.busy||!s.shakes||!s.balls.length,15]];
  if(!inf)btns.unshift(['undo','撤回','paper','undo',!canUndo()]);
  else btns.push(['again','重开','paper','again']);
  u.bottom(btns,821);
 }
 function key(k,on,repeat){
  if(!on||s.done)return;
  if(k==='ArrowLeft'||k==='ArrowRight')cursor=pos(cursor+(k==='ArrowLeft'?-1:1)*19);
  if(k===' '&&!repeat)drop(cursor);
 }
 return {paint,step,down,move,up,action,key,canUndo,cancel(){aim=false;queued=null},
  live:()=>s.busy>0||burst.length||aim,celebrate:tickUI,save:()=>({s,past,cursor}),
  status:()=>({text:(inf?'续杯':'配方 '+J.target(s)+' / '+l.pack.length)+'，已投 '+s.drops+' 颗，'+s.score+' 分',drops:s.drops,orders:J.target(s),choice:s.choice,next:s.ahead,score:s.score,busy:!!s.busy})}
}
module.exports={meta,create};
