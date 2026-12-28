'use strict';
const levels=require('./lamp.levels.json');
const {fire,neighbor,bits,locked,period,rotate,route,valid,rot}=require('./lamp.logic');
const {clamp,ease,TAU}=require('../core/util');
const meta={id:'lamp',title:'萤火灯会',play:'点亮花灯',extra:'每日一局',daily:true,mascot:6,
 chapters:['长街初夜','石桥灯影','双线水巷','同心结','满城流光'],
 tag:'轻转灯路，让萤火照亮整条街',cheer:'万家灯火',unit:' 转',lower:true,starRule:'不看提示，用最少的转数点亮全城可获三星',
 tips:[['轻点转一格','从金色萤火出发，接通每段灯路和花灯。','每点一块，顺时针旋转四分之一圈。'],['看清固定和桥面','带铜钉的灯座不可转动。桥上两路','彼此独立，直行通过，不会拐弯。'],['解开同心结','两块挂有相同印记的砖会一起转。','先调成对的，再接其余路段。']]};
function shape(spec){
 const d=Math.min(111,375/spec.w,448/spec.h),x=216-spec.w*d*.5,y=405-spec.h*d*.5;
 return {x,y,d,at:i=>[x+(i%spec.w+.5)*d,y+(Math.floor(i/spec.w)+.5)*d]}
}
function create(a,n,stored){
 const l=levels[n],s=stored||{tiles:l.tiles.slice(),past:[],used:false},g=shape(l);
 if(!valid(l,s.tiles)||!Array.isArray(s.past)||s.past.length>=l.limit||s.past.some(i=>!Number.isInteger(i)||i<0||i>=s.tiles.length||locked(l,i)))throw Error('invalid lantern');
 const {p,ui:u,fx}=a,c=p.c;
 let power=fire(l,s.tiles),flicker={},spin={},hint=-1,downId=-1,ending=0;
 if(power.won)throw Error('finished board');
 const warm=['#ffdb51','#fff3a3','#ff943c','#8cffdc'];
 const pending=()=>route(l,s.tiles);
 function change(i,back=false){
  if(i<0||!s.tiles[i])return;
  if(locked(l,i)){
    const [x,y]=g.at(i);
    fx.number(l.cross.includes(i)?'纵横分流':i===l.source?'萤火起点':'铜钉固定',x,y-15,'#fff6b1',15);
    a.sound('bump',.68);return;
  }
  const before=s.tiles.slice(),prev=power;
  if(back)for(let r=0;r<3;r++)rotate(l,s.tiles,i);
  else {s.past.push(i);rotate(l,s.tiles,i)}
  if(!a.calm)for(let j=0;j<before.length;j++)if(before[j]!==s.tiles[j]){
   spin[j]={start:a.time,dir:back?-1:1};
  }
  hint=-1;power=fire(l,s.tiles);
  for(let j=0;j<power.lit.length;j++){
    if(power.lit[j]&&!prev.lit[j]){
     flicker[j]=a.time+(a.calm?0:Math.min(.33,Math.max(0,power.dist[j]-power.dist[i])*.048));
     if(l.lights.includes(j))fx.spawn(...g.at(j),warm,.58);
    }
    if(!power.lit[j])delete flicker[j]
  }
  if(power.on>prev.on){
    a.sound(power.on-prev.on>1?'chain':'ping');
    if(power.on-prev.on>1)fx.number('连亮 '+(power.on-prev.on)+' 盏',216,g.y+16,'#ffe895',20);
  }else if(!back)a.sound('slide',.7);
  if(power.won){
    ending=.001;const v=s.past.length;
    a.finish({won:true,stars:v===l.par&&!s.used?3:v<=l.par+3?2:1,score:v,line:'点亮 '+power.on+' 盏   ·   转动 '+v+' 次',
     detail:v===l.par&&!s.used?'一转不多，满城灯火为你亮起':'最佳路线只需转动 '+l.par+' 次',wait:1.06});
  }else if(s.past.length===l.limit)a.finish({won:false,line:'灯油用完了',detail:'撤回刚才的转动，再顺着金光检查。',score:s.past.length});
  else a.save()
 }
 const canUndo=()=>s.past.length>0;
 function action(key){
   if(key==='undo'&&canUndo())change(s.past.pop(),true);
   if(key==='hint'){
    const q=pending();
    if(q.length+s.past.length>l.limit){a.toast('灯油不足，先撤回走错的几步');return}
    hint=q.find(i=>power.lit[i]||bits.some((b,d)=>{const j=neighbor(i,d,l.w,l.h);return j!==-1&&power.lit[j]}))??q[0]??-1;
    s.used=true;a.sound('good');a.save()
   }
 }
 function tile(x,y){
   const j=Math.floor((x-g.x)/g.d),k=Math.floor((y-g.y)/g.d);
   return j<0||k<0||j>=l.w||k>=l.h?-1:j+k*l.w
 }
 function down(x,y){downId=tile(x,y)}
 function up(x,y){const i=tile(x,y);if(i===downId)change(i);downId=-1}
 function paint(t){
  const {x,y,d,at}=g,w=l.w*d,h=l.h*d;
  const helper=n===0&&s.past.length<l.par&&hint<0&&!ending?pending()[0]:hint;
  const tm=a.calm?0:t;
  u.stats([['点亮花灯',power.on+' / '+l.lights.length],['剩余灯油',(l.limit-s.past.length)+' 转'],['最短',l.par+' 转']],108);
  p.shadow('#0a1429c9',16,7);
  p.box(x-12,y-12,w+24,h+26,16,p.vert(y,h,'#bb8849','#4c2c23','#b88646'),'#342222',3);p.clean();
  p.box(x-9,y-9,w+18,h+18,14,'#081f32','#f5cd80',1.8);
  p.box(x-6,y-6,w+12,h+12,10,'#122536','#6a673d',1.6);
  for(const xx of [x-5,x+w+5])for(const yy of [y-5,y+h+5])p.star(xx,yy,6.3,true,'#ffdd8a','#865a32');
  const drawPath=(mask,over=false)=>{
    const b=d*.505;
    c.beginPath();
    if([3,6,9,12].includes(mask)){
     const xx=mask&2?b:-b,yy=mask&4?b:-b;
     c.moveTo(xx,0);c.lineTo(xx*.45,0);c.quadraticCurveTo(0,0,0,yy*.45);c.lineTo(0,yy)
    }else for(let q=0;q<4;q++)if(mask&bits[q]){
     c.moveTo(0,0);c.lineTo([0,b,0,-b][q],[-b,0,b,0][q])
    }
  };
  function track(mask,on,under=false){
    drawPath(mask);p.ink(null,on?'#ad7334':'#091d2a',d*.226);
    p.ink(null,on?'#ffb83e':'#5a8988',d*.168);
    p.ink(null,on?'#fff1a0':'#9ab4a0',d*.076);
    if(!on)return;
    const z=((tm*.65)%1)*d*.49;
    for(let q=0;q<4;q++)if(mask&bits[q]&&![3,6,9,12].includes(mask))
      p.disk([0,z,0,-z][q],[-z,0,z,0][q],1.5,'#fffbe7')
  }
  for(let i=0;i<s.tiles.length;i++){
    const m=s.tiles[i],[cx,cy]=at(i),rr=d*.5-1.75;
    if(!m){
      p.box(cx-rr,cy-rr,rr*2,rr*2,d*.104,'#0d2132');
      c.save();c.beginPath();c.arc(cx,cy,d*.305,0,TAU);c.clip();p.img(7,cx,cy,d*.68,d*.68,.21*Math.sin(tm*1.6+i));c.restore();continue;
    }
    const t0=flicker[i],on=power.lit[i]&&(!t0||t0<=t||ending);
    const pin=locked(l,i),bridge=l.cross.includes(i),blink=spin[i],turn=blink&&!a.calm?Math.max(0,1-(t-blink.start)/.196):0;
    p.tr(cx,cy,0,downId===i?.95:1);
    p.box(-rr,-rr,rr*2,rr*2,d*.104,on?p.vert(-rr,rr*2,'#326d68','#1f544f') : p.vert(-rr,rr*2,'#234054','#133348'),on?'#c6aa6e':'#477084',1.35);
    p.box(-rr+3,-rr+3,rr*2-6,rr*2-6,d*.08,null,on?'#e4ca6a48':'#5986924e',.8);
    if(pin&&i!==l.source)for(const z of [-1,1])p.disk(z*d*.351,z*d*.351,d*.037,'#f0c57a','#633d28',.95);
    p.tr(0,0,turn?-blink.dir*turn**2*TAU/4:0);
    if(bridge){
      track(10,on&&(power.lit[i]&10),true);
      p.box(-d*.18,-d*.27,d*.36,d*.54,4,'#061828','#d4a966',1.45);
      track(5,on&&(power.lit[i]&5));
    }else track(m,on);
    p.end();
    if(i===l.source||l.lights.includes(i)){
      const src=i===l.source;
      if(on)p.glow(0,0,d*(.58+.06*Math.sin(tm*3+i)),'rgba(255,202,51,.64)');
      p.disk(0,0,d*.347,on?'#75441d':'#122135',on?'#ffce65':'#456767',1.8);
      p.c.save();p.c.beginPath();p.c.arc(0,0,d*.407,0,TAU);p.c.clip();
      if(!on)p.c.globalAlpha=.63;
      const art=src?3:[0,1,2][i%3];
      p.img(art,0,on?Math.sin(tm*3+i)*1.6:0,d*.74,d*.74,src?0:.044*Math.sin(tm*2+i));
      if(!on)p.disk(0,0,d*.335,'#0c254e79');
      p.end();
      if(on&&!src)p.sparkle(d*.24,-d*.21,6+1.4*Math.sin(tm*3.6+i));
      if(!pin&&!src){
        p.disk(d*.315,-d*.32,d*.102,'#184151','#dbb970',1);
        p.icon('again',d*.315,-d*.32,d*.146,'#fff7c8')
      }
    }else if(!bridge&&![3,6,9,12].includes(m)){
      p.disk(0,0,d*.075,on?'#ffffc4':'#aac4ae',on?'#ffe785':'#517c7d',1.2)
    }
    const pair=l.links.findIndex(q=>q.includes(i));
    if(pair>=0){
     const u=-d*.298;
     p.disk(u,u,d*.155,pair===0?'#ad3572':'#2568c4','#ffe8ba',1.5);
     p.text(pair===0?'甲':'乙',u,u+.4,d*.178,'#fff5cc');
    }
    if(i===helper){
     p.box(-rr+.4,-rr+.4,rr*2-.8,rr*2-.8,9,null,'#fff7a3',3);
     const by=rr*.7;
     p.disk(by,by,13,'#ffbd41','#fffcd2',1.8);
     p.icon('again',by,by,17,'#8b421a',tm*1.25);
    }
    if(on&&t0&&t-t0<.4&&!a.calm)p.disk(0,0,d*.39,null,'#ffdf89',2);
    p.end()
  }
  const ey=Math.min(701,g.y+h+62),txt=ending?'满城花灯都亮了！':helper>=0?'轻点金框里的灯路，顺时针转动':
    power.on===l.lights.length?'还差几段暗路，接上全部金线':l.links.length?'相同印记的砖会一起转动':l.cross.length?'桥上直行，竖路和横路各走各的':l.anchors.length<l.lights.length+1?'带小箭头的花灯也能转动':'转动灯路，连接萤火和所有花灯';
  p.disk(67,ey,36,'#173441','#eeba6e',1.6);
  c.save();c.beginPath();c.arc(67,ey,34,0,TAU);c.clip();p.img(6,67,ey,73,79,-.02*Math.sin(tm*1.8));c.restore();
  p.box(112,ey-26,243,53,18,'#132539cf','#cca2618a',1.05);
  const lit=power.lit.filter(Boolean).length,count=l.solved.filter(Boolean).length;
  p.text('灯路  '+lit+' / '+count,233,ey-8,16,'#fff1c5',700,'center',185,'#14223d',3);
  u.bar(120,ey+11,222,8,lit/count,'#ffc85c');
  if(ending)for(let i=0;i<7;i++)p.img([0,1,2][i%3],35+i*60,950-ending*650+(i%3)*86,48,59,.15*Math.sin(t+i));
  u.message(txt,739,390);
  u.bottom([['undo','撤回','paper','undo',!canUndo()],['hint','提示','main','hint'],['again','重开','alt','again']])
 }
 return {paint,step(){},action,down,up,cancel:()=>{downId=-1},canUndo,live:()=>Object.keys(spin).some(i=>a.time-spin[i].start<.42),
  celebrate:dt=>{ending+=dt},save:()=>s,
  status:()=>({text:'已亮 '+power.on+' / '+l.lights.length+' 盏，转动 '+s.past.length+' 次',moves:s.past.length,lights:power.on,hint})}
}
module.exports={meta,create,levels,shape};
