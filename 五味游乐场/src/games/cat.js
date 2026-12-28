'use strict';
const levels=require('./cat.levels.json');
const {make}=require('./cat.logic');
const {clamp,lerp,ease,remap,TAU}=require('../core/util');
const meta={
 id:'cat',title:'猫咪借个道',play:'帮橘猫出门',extra:'每日一局',daily:true,mascot:0,
 chapters:['木窗晨光','多肉小院','铃铛走廊','午睡大堂','双铃阁楼'],
 tag:'挪开贪睡的猫，送小橘出门',cheer:'小橘溜出去啦',unit:' 步',lower:true,starRule:'不看提示，在最佳步数内出门可获三星',
 tips:[['顺着身体拖','横着睡的猫只能左右移动，竖着睡的','猫只能上下移动。轻点头尾可挪一格。'],['让小橘从右边走','把戴铃铛的橘猫移到右边门口。','花盆是固定的，不能挪动。'],['踩亮金铃','金铃垫出现时，先让其他猫压住。','保持所有铃铛点亮，门才会打开。']]
};
const L=26,T=227,D=61.4,goalY=T+D*2.5;
function center(b,v){return b.axis?[L+(b.line+.5)*D,T+(v+b.len/2)*D]:[L+(v+b.len/2)*D,T+(b.line+.5)*D]}
function create(a,n,stored){
 const spec=levels[n],m=make(spec),B=m.bodies;
 let s=stored||{pos:m.init.slice(),past:[],used:false};
 if(!m.valid(s.pos)||m.done(s.pos)||!Array.isArray(s.past)||s.past.length>=spec.limit||s.past.some(p=>!m.valid(p)))throw Error('invalid cat save');
 let drag=null,hint=null,fail=null,win=0,moveT=0,old=null,last=-1;
 const {p,ui:u,fx}=a;
 const openingPlan=n===0?m.solve(m.init):null;
 const colors=['#fffbbb','#ffb23e','#fff4d9','#41fbb4'];
 const canUndo=()=>s.past.length>0;
 function suggest(){
  const plan=m.solve(s.pos);
  if(!plan?.length){a.toast('试试先撤回一步');return}
  if(plan.length+s.past.length>spec.limit){a.toast('余下步数不够，先撤回几步');return}
  const [id,to]=plan[0];hint={id,to};s.used=true;a.save();a.sound('good')
 }
 function action(id){
   if(id==='undo'&&canUndo()){
     old=s.pos;s.pos=s.past.pop();last=old.findIndex((v,i)=>v!==s.pos[i]);moveT=a.calm?0:.16;
     hint=fail=drag=null;a.save()
   }else if(id==='hint')suggest()
 }
 function slide(id,to,release){
  if(s.pos[id]===to){if(release!==to){old=s.pos.slice();old[id]=release;moveT=a.calm?0:.1;last=id}return}
  const prior=m.map(s.pos),was=m.door(prior);
  s.past.push(s.pos.slice());old=s.pos.slice();old[id]=release;s.pos[id]=to;
  hint=fail=null;moveT=a.calm?0:.14;last=id;
  const [x,y]=center(B[id],to);fx.spawn(x,y,colors,.45);a.sound(id===0?'pop':'slide');
  const map=m.map(s.pos);
  if(!was&&m.door(map)){
   a.sound('good');fx.spawn(390,goalY,colors,.88);
  }
  if(m.done(s.pos)){
   win=.001;
   const cnt=s.past.length;
   a.finish({won:true,score:cnt,stars:cnt===spec.par&&!s.used?3:cnt<=spec.par+3?2:1,
    line:cnt+' 步出门   ·   最佳 '+spec.par+' 步',detail:!s.used&&cnt===spec.par?'一气呵成，刚好最短路线！':s.used?'下次不看提示，挑战三星':'还有 '+(cnt-spec.par)+' 步可以省下来',wait:.82});
  }else if(s.past.length>=spec.limit)a.finish({won:false,score:s.past.length,line:'小橘还在等你',detail:'步数用完了，退一步换条路。'});
  else{if(s.pos[0]===4&&!m.door(map))a.toast('再找一只猫压住金铃');a.save()}
 }
 function down(x,y){
  const i=Math.floor((x-L)/D),j=Math.floor((y-T)/D);
  if(i<0||i>=6||j<0||j>=6)return;
  const v=m.map(s.pos)[i+j*6];
  if(v===1){a.toast('花盆不能移动');return}
  if(!v)return;
  const id=v-2,b=B[id],r=m.bounds(s.pos,id);
  moveT=0;fail=null;
  drag={id,b,r,axis:b.axis,v:s.pos[id],start:b.axis?y:x,delta:0};
  a.sound('touch',.6)
 }
 function move(x,y){
  if(!drag)return;
  const d=drag;d.delta=(d.axis?y:x)-d.start;d.v=clamp(s.pos[d.id]+d.delta/D,d.r[0],d.r[1])
 }
 function up(x,y){
  if(!drag)return;move(x,y);
  const {id,b,r,v,start,delta}=drag;drag=null;
  let dest=Math.round(v);
  if(Math.abs(delta)<7){
   const at=s.pos[id],sign=start<center(b,at)[b.axis]? -1:1;
   dest=clamp(at+sign,r[0],r[1]);
   if(dest===at)dest=clamp(at-sign,r[0],r[1]);
  }else if(dest===s.pos[id]&&Math.abs(delta)>D*.28)dest=clamp(dest+Math.sign(delta),r[0],r[1]);
  if(dest===s.pos[id]&&r[0]===r[1]){
   const [cx,cy]=center(b,dest);fail={id,t:.4};a.sound('bump');
   const txt=id===0?'先移开挡路的猫':'两头都被挡住了';
   fx.number(txt,cx,cy-25,'#ffefb8',15);return
  }
  slide(id,dest,v);
 }
 function step(dt){
  moveT=Math.max(0,moveT-dt);if(fail&&(fail.t-=dt)<=0)fail=null;
 }
 function pot(x,y){
  p.oval(x,y+8,23,22,'#642b1c66');p.disk(x,y+3,22,'#9c4f2a','#733519',1.5);
  p.disk(x,y,22,'#f3a96d','#8a4528',1.4);p.disk(x,y,18,'#623a24','#ffdcab',2);
  for(let i=0;i<11;i++){
   p.tr(x,y,i*2.398);p.oval(0,-11+i*.6,6-i*.16,12-i*.57,p.vert(-21,18,i>6?'#d6fb70':'#badd75','#25855c'),'#24633d',1);p.end()
  }
  p.disk(x,y,3,'#ffeca2')
 }
 function bell(x,y,on,t){
   if(!on)p.disk(x,y,22+1.3*Math.sin(t*3),'#ffcf534c','#9a571f',1.5);
   p.tr(x,y,Math.sin(t*3)*.13,on?.71:1);
   p.disk(0,0,17,on?'#18976c':'#f69725',on?'#ffffb9':'#954316',2);
   if(on)p.icon('ok',0,0,24,'#fff6a8');
   else{
    p.oval(0,-1,11,12,p.vert(-12,21,'#ffffc9','#ffd62b','#ee8d0c'),'#874506',1.3);
    p.line(-11,3,11,3,'#995712',2);p.disk(0,5,2.4,'#845012');p.line(0,4,0,10,'#924504',1.8);p.oval(-4,-7,3,1.4,'#ffffdf');
   }
   p.end()
 }
 function cat(b,v,t,glow=false,shake=0){
  const [cx,cy]=center(b,v),id=b.id,main=id===0,width=D*b.len-3,h=D-4;
  const ix=main?0:1+(id-1+n*2)%7;
  const rot=b.axis?Math.PI/2:0;
  const sc=glow?1.045:1;
  p.tr(cx+shake+(main&&win?ease(win/.72)*174:0),cy-(glow?3:0),rot,!main&&!b.axis&&id%3===1?-sc:sc,sc);
  if(glow){p.shadow('#fff585',12,0);p.box(-width/2,-h/2,width,h,h*.42,'#fff174');p.clean()}
  if(main||glow){
    p.box(-width/2-1,-h/2,width+2,h,h*.42,main?'#f2b13c':'#ffe7a1',glow?'#fffda0':'#fff0a9',glow?3:2);
  }
  p.shadow('#4e241688',glow?10:4,glow?7:3);
  if(b.len===2)p.img(ix,0,0,width,h,0,true);
  else{
    // Stretch a strip of fur on the torso only, leaving face and tail intact.
    const [x,y,w,r]=p.art.frames[ix],tail=width*.19,head=width*.41;
    const blit=(u,z,v,d)=>p.c.drawImage(p.art.atlas,x+u*w,y,z*w,r,v,-h/2,d,h);
    p.box(-width*.48,-h*.36,width*.95,h*.80,h*.39,'#4e24165d');p.clean();
    blit(0,.29,-width*.5,tail+.5);blit(.29,.15,-width*.5+tail,width-head-tail+.5);blit(.44,.56,width*.5-head,head);
  }
  p.clean();
  if(main){
    p.disk(-width*.22,2,14,'#94400f9c','#fff2b9d1',1.4);p.icon('arrow',-width*.22,2,21,'#fff4c3')
  }
  if(!a.calm&&!main&&!glow&&(Math.floor((t+id*.7)/3)%4===0)){
   const q=(t+id*.7)%3;p.alpha(Math.max(0,Math.sin(q*Math.PI/3)));
   p.text('z',width*.17,-11-4*q,11+2*q,'#fff6d8',800,'center',24,'#5c4338',1.8);p.end()
  }
  p.end()
 }
 function paint(t){
   if(a.calm)t=0;
   const left=spec.limit-s.past.length,board=m.map(s.pos),isOpen=m.door(board);
   const status=spec.bells.length?['金铃',spec.bells.filter(i=>board[i]>2).length+' / '+spec.bells.length]:['已挪',s.past.length+' 步'];
   u.stats([['剩余',left+' 步'],status,['最短',spec.par+' 步']],114);
   u.tag(spec.bells.length?'压住全部金铃，送小橘出门':'把小橘送到右边的门口',216,177,268,35,16);
   const size=D*6;
   p.shadow('#4b210cb0',12,7);
   p.box(L-17,T-17,size+34,size+38,19,p.vert(T,size,'#49230e','#703319','#602808'),'#431e0a',2.5);p.clean();
   p.box(L-15,T-15,size+30,size+30,17,p.vert(T,size,'#ffc676','#cb722c','#ed9a47'),'#ffdda0',2);
   p.box(L-5,T-5,size+10,size+10,11,'#63330e','#944618',3);
   const goalRow=goalY-D/2;
   p.box(L+size-7,goalRow-3,39,D+6,7,isOpen?'#105948':'#8a2919','#ffbe62',2);
   p.fill(L+size-2,goalRow+1,39,D-2,p.grad(L+size-2,0,432,0,isOpen?'#f9c357':'#b3522a',isOpen?'#269b7e':'#73261a'));
   if(isOpen)p.icon('right',412+Math.sin(t*4)*2,goalY,29,'#fff9c8');
   else p.icon('lock',413,goalY,24,'#ffe2a2');
   for(let j=0;j<6;j++)for(let i=0;i<6;i++){
    const x=L+i*D,y=T+j*D,index=i+6*j;
    const active=drag&&(drag.axis?i:j)===drag.b.line;
    p.box(x+.4,y+.5,D-1,D-1,4,j===2?p.vert(y,D,'#ffe3a0','#ffc256'):active?'#ffefb6':(i+j)%2?'#da9f61':'#e7b271');
    p.line(x+4,y+2,x+D-5,y+2,'#fff0c455',1.8);
    if(j===2&&board[index]===0)p.icon('right',x+D/2,y+D/2,20,'#b7622987');
    if(j!==2&&index%4===0&&board[index]===0)p.icon('paw',x+D/2,y+D/2,21,'#97532938',-.45);
    if(board[index]===1)pot(x+D/2,y+D/2);
   }
   for(const x of [19,401])for(const y of [T-8,T+size+8]){p.disk(x,y,3.4,'#ffc15d','#783717',1.2);p.disk(x-1,y-1,1,'#fff4bc')}
   if(drag){
    const b=drag.b,[lo,hi]=drag.r;
    const [cx,cy]=center(b,lo),cells=hi-lo+b.len;
    p.tr(cx,cy,b.axis?Math.PI/2:0);p.box(-b.len*D/2+1,-D/2+1,cells*D-2,D-2,16,'#fcfff057','#fff6aa',3);p.end();
   }
   for(const i of spec.bells)bell(L+(i%6+.5)*D,T+(Math.floor(i/6)+.5)*D,false,t);
   const tutor=n===0&&!hint&&s.past.length<2&&!win;
   const h=hint||(tutor?(()=>{const q=(s.past.length===0?openingPlan:m.solve(s.pos))?.[0];return q?{id:q[0],to:q[1]}:null})():null);
   for(const b of B){
    if(b.id===drag?.id)continue;
    const shift=moveT>0&&b.id===last;
    cat(b,shift?lerp(old[b.id],s.pos[b.id],ease(1-moveT/.16)):s.pos[b.id],t,h?.id===b.id,fail?.id===b.id&&!a.calm?Math.sin(fail.t*48)*4:0);
   }
   for(const i of spec.bells)if(board[i]>2&&board[i]-2!==drag?.id)bell(L+(i%6+.5)*D,T+(Math.floor(i/6)+.5)*D+11,true,t);
   if(drag)cat(drag.b,drag.v,t,true);
   let msg=spec.bells.length?'金铃亮起后，再把小橘往右挪':spec.stones.length?'花盆不能移动，试试另一个方向':'沿着猫的身体拖动，也能轻点头尾';
   if(h&&!drag&&!win){
     const b=B[h.id],[x,y]=center(b,s.pos[b.id]),[tx,ty]=center(b,h.to);
     p.tr(tx,ty,b.axis?Math.PI/2:0);p.box(-D*b.len/2+3,-D/2+3,D*b.len-6,D-6,18,'#fffada33','#ffffbf',2.5);p.end();
     const z=.04*Math.sin(t*5);p.arrow(x,y,lerp(x,tx,.94+z),lerp(y,ty,.94+z),'#fffec2',1.23);
     const dir=b.axis?(ty>y?'下':'上'):(tx>x?'右':'左');
     msg=(h.id===0?'把小橘':'把发光的猫咪')+'向'+dir+'挪 '+Math.abs(h.to-s.pos[b.id])+' 格';
   }
   p.tr(216,643);p.icon('paw',-114,0,24,'#74351f');p.icon('paw',114,0,24,'#74351f',.28);
   u.bar(-88,-4,176,9,left/spec.limit,left<3?'#f65436':'#ffce50');p.end();
   u.message(win?'小橘出门晒太阳啦！':msg,722);
   u.bottom([['undo','撤回','paper','undo',!canUndo()],['hint','提示','main','hint'],['again','重开','alt','again']]);
 }
 return {paint,step,action,canUndo,down,move,up,cancel(){drag=null},live:()=>!!drag||moveT>0||!!fail,
  celebrate(dt){if(win)win+=dt},save:()=>s,
  status:()=>({text:'已挪 '+s.past.length+' 步，最短 '+spec.par+' 步',moves:s.past.length,goal:s.pos[0],door:m.door(m.map(s.pos)),hint})}
}
module.exports={meta,create,levels,center};
