'use strict';
const BBQFlow=require('./flow');
const {ellipse,rounded,backdrop:paintRegion}=require('./shapes');
function createStall(ctx,R,backdrop,atlas,surface,rewardLabel){
  const W=941,H=1835,extra=164;
  const cells=[[42,36,346,352],[442,34,370,365],[865,47,351,340],
    [24,468,381,327],[433,453,383,359],[842,435,386,371],
    [25,865,378,342],[421,852,402,369],[845,853,387,365]];
  const F=BBQFlow,columns=[151,364,577,790],sockets=[476,564,652],dips=[121,295,470,645,819];
  const sites=s=>s.sites;
  function transition(s,m){
    if(!m.emptied&&!m.reveal)return null;
    const L=R.levels[s.level],before=sites(s);
    const result=F.advance(L,before,m.removed,true,s.next,m.food);
    let shelf=previews(s,before);
    for(const part of result.segments){
      part.old=shelf;
      shelf=previews(s,part.sites,part.next);
      part.upcoming=shelf;
    }
    const travel=Math.max(0,...result.sites.map(o=>{
      const old=before.find(a=>a.p===o.p)||F.source(L,o.p,before);
      return Math.hypot(o.x-old.x,o.y-old.y);
    }));
    const extraFrames=result.steps.length-1-result.segments[0].end;
    const span=Math.min(1060,Math.min(715,Math.max(travel<3?140:402,326+travel*.68))+extraFrames*4.4);
    return {...result,before,start:112,span};
  }
  function poses(a,t){
    return F.sample(a.steps,(t-a.start)/a.span);
  }
  const shape={
    2:[[-.454,-.07],[.46,.085]],
    3:[[-.462,-.23],[.425,-.312],[.043,.484]],
    4:[[-.382,-.386],[.393,-.377],[-.4,.389],[.375,.39]],
    5:[[-.311,-.513],[.394,-.465],[.558,.202],[.003,.59],[-.568,.143]]
  };
  const scales=[0,0,1.022,.92,.788,.697];
  // Leave a visible gap between identical silhouettes. Use the original
  // centres and hit areas even after only one of the siblings remains.
  const portionSize=(o,d)=>!o.repeated?d:d*(o.size===2?.91:o.size===3?.92:.965);
  const angles=[.12,-.19,.22,-.094,.16,-.11,.051,.18,-.17,.065,-.073];
  const sf=atlas.width/1254;
  function grad(y1,y2,stops){
    const f=ctx.createLinearGradient(0,y1,0,y2);stops.forEach((c,i)=>f.addColorStop(i/(stops.length-1),c));return f;
  }
  function oval(x,y,rx,ry,fill,stroke,width=1){
    ctx.beginPath();ellipse(ctx,x,y,rx,ry,0,0,2*Math.PI);
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function round(x,y,w,h,r,fill,stroke,width=1){
    ctx.beginPath();rounded(ctx,x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function segment(x,y,x2,y2,col,l=1){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=col;ctx.lineWidth=l;ctx.stroke();
  }
  function font(t,x,y,size,color,weight=800){
    ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=(weight>=700?'bold ':'normal ')+size+'px "PingFang SC","Microsoft YaHei","Heiti SC","Heiti TC",sans-serif';ctx.fillText(t,x,y);
  }
  function food(k,x,y,d,a=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    const [sx,sy,w,h]=cells[k],k0=d/Math.max(w,h);
    ctx.shadowColor='rgba(55,18,3,0.46)';ctx.shadowBlur=2;ctx.shadowOffsetY=2;
    ctx.drawImage(atlas,sx*sf,sy*sf,w*sf,h*sf,-w*k0*.5,-h*k0*.5,w*k0,h*k0);ctx.restore();
  }
  function onPlate(o,b,s,spin=0){
    const level=R.levels[s.level];
    if(level.wheels.includes(o.p)){
      const eaten=level.plates[o.p].filter(q=>s.where[q.id]!==0).length;
      const th=-Math.PI*.5+(o.j-eaten-spin)*Math.PI*2/o.size;
      const arm=b.r*(o.size===5?.593:o.size===4?.554:.508);
      return {x:b.x+Math.cos(th)*arm,y:F.lip+(b.y+Math.sin(th)*arm)*F.ky-3,
        d:b.r*scales[o.size]*.965,a:angles[o.j+o.size]+spin*.05};
    }
    const [u,v]=shape[o.size][o.j],theta=b.a+(o.p%2===0?0:Math.PI);
    const c=Math.cos(theta),sn=Math.sin(theta);
    const x=b.x+(c*u-sn*v)*b.r;
    const y=F.lip+(b.y+(sn*u+c*v)*b.r)*F.ky-4;
    const a=angles[(o.p+o.j*5+o.type*2)%angles.length]+b.a*.19;
    return {x,y,d:b.r*scales[o.size],a};
  }
  function position(o,s,layout){
    const b=(layout||sites(s)).find(b=>b.p===o.p);
    return b?onPlate(o,b,s):null;
  }
  const rest=i=>({x:dips[i],y:646+extra,d:111,a:0});
  function plate(x,y,r,warm){
    ctx.save();ctx.translate(x,y);
    const c=ctx;
    const ry=r*F.ky,rim=warm?'#843920':'#194442';
      function draw(rx,dy,offset,fill,line,width){
        c.beginPath();ellipse(c,0,offset,rx,dy,0,0,Math.PI*2);
        if(fill){c.fillStyle=fill;c.fill()}
        if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
      }
      function enamel(colors){
        const gradient=c.createLinearGradient(0,-ry,0,ry+9);
        colors.forEach((v,i)=>gradient.addColorStop(i/(colors.length-1),v));return gradient
      }
      c.shadowColor='#4c210697';c.shadowBlur=10;c.shadowOffsetY=8;
      draw(r-1,ry-1,7,enamel(['#d2a872','#fdf3cb','#b8854f']),'#743816',3);
      c.shadowColor='transparent';
      draw(r,ry,0,enamel(['#fffdf5','#fffbe6','#f3d3a1']),rim,4);
      draw(r-5,ry-5,0,null,'#fffef1',3);
      draw(r-10,ry-10,0,null,warm?'#d17242':'#659284',2.3);
      draw(r-18,ry-17,-1,enamel(['#ddb580','#fff1d9','#fffae6']),'#e1bb8c',1.5);
      c.lineWidth=3.5;c.strokeStyle='#fffdf3';c.beginPath();ellipse(c,0,-2,r-14,ry-13,0,3.64,5.22);c.stroke();
    ctx.restore();
  }
  function highlight(x,y,r,color='#ffef87'){
    ctx.save();ctx.shadowBlur=14;ctx.shadowColor='#ff9d0a';
    oval(x,y,r,r,null,'#a55413',9);oval(x,y,r,r,null,color,5);
    ctx.restore();
  }
  function platter(s,b,hint,hidden,empty=false,anim=null){
    const y=F.lip+b.y*F.ky;
    plate(b.x,y,b.r,(b.p+2*s.level)%4===1);
    if(empty)return;
    const L=R.levels[s.level],isWheel=L.wheels.includes(b.p);
    const lid=R.lid(s,b.p),raising=anim&&anim.move.lifted.includes(b.p);
    const spin=anim&&anim.move.spin&&L.pieces[hidden].p===b.p?Math.min(1,Math.max(0,(anim.t-65)/235)):0;
    const phase=spin*spin*(3-2*spin);
    const parts=[];
    for(const o of R.levels[s.level].plates[b.p]){
      if(s.where[o.id]!==0||o.id===hidden)continue;
      parts.push([o,onPlate(o,b,s,phase)]);
    }
    parts.sort((a,b)=>a[1].y-b[1].y);
    for(const [o,v] of parts){
      if(hint===o.id)highlight(v.x,v.y,v.d*.494);
      const locked=R.blocked(s,o.id);
      ctx.save();
      if(locked==='wheel')ctx.globalAlpha=phase>=.8&&o.j===L.pieces[hidden].j+1?1:.52;
      food(o.type,v.x,v.y,portionSize(o,v.d),v.a);
      ctx.restore();
      if(locked==='ice'){
        const thaw=anim&&anim.move.thaw&&L.pieces[hidden].p===b.p?Math.min(1,anim.t/300):0;
        frozen(v,thaw);
      }
    }
    if(isWheel&&parts.length>0){
      const current=R.remaining(s,b.p)[0];
      const focused=parts.find(([o])=>o.id===current.id+(spin>.76?1:0));
      if(focused){
        const v=focused[1];highlight(v.x,v.y,v.d*.51,'#ffdb45');
        ctx.save();ctx.translate(b.x,y-4);
        oval(0,0,29,29,'#b35912','#ffd88b',4);
        ctx.beginPath();ctx.strokeStyle='#ffedba';ctx.lineCap='round';ctx.lineWidth=5;ctx.arc(0,0,15,-1,3.6);ctx.stroke();
        segment(-15,-6,-14,5,'#fff0b0',4);segment(-15,-6,-5,-3,'#fff0b0',4);ctx.restore();
      }
    }
    if(lid){
      const u=raising?Math.min(1,Math.max(0,(anim.t-anim.travel)/315)):0;
      if(u<1)cover(b.x,y-u*65,b.r,lid,1-u);
    }
  }
  function cover(x,y,r,n,a){
    ctx.save();ctx.globalAlpha=a;ctx.translate(x,y);
    oval(0,2,r*.988,r*.86,'#392c2b','#c79a62',5);
    const g=ctx.createRadialGradient(-r*.37,-r*.59,0,0,0,r*1.12);
    ['#efe3c3','#968b80','#615251','#332829','#16171d'].forEach((c,i)=>g.addColorStop(i/4,c));
    oval(0,-6,r*.93,r*.80,g,'#161619',5);
    oval(0,-6,r*.86,r*.744,null,'#ffffee52',3);
    oval(0,-r*.50,32,23,'#281c19','#493833',4);
    oval(0,-r*.565,29,20,grad(-r*.70,-r*.45,['#ffdf94','#a25a28']),'#512f22',4);
    font('还差 '+n+' 串',0,r*.14,Math.min(44,r*.3),'#fff5d3');
    ctx.restore();
  }
  function frozen(v,u){
    const d=v.d;
    ctx.save();ctx.translate(v.x,v.y);ctx.rotate(-.135);
    ctx.globalAlpha=1-u;
    round(-d*.5,-d*.5,d,d,17,grad(-d*.5,d*.5,['#cefaffb8','#3faedc87','#56d8ffb5']),'#c5fdff',5);
    segment(-d*.4,-d*.13,-d*.07,-d*.42,'#ffffffbc',6);
    segment(d*.21,d*.44,d*.43,d*.22,'#ffffffbe',4);
    oval(d*.33,-d*.33,26,26,'#207eae','#d9fbff',4);
    ctx.translate(d*.33,-d*.33);
    for(let i=0;i<6;i++){
      segment(0,0,0,-18,'#fff',3.7);segment(0,-10,-6,-14,'#fff',3);segment(0,-10,6,-14,'#fff',3);ctx.rotate(Math.PI/3)
    }
    ctx.restore();
  }
  function previews(s,layout=sites(s),start=s.next){
    const L=R.levels[s.level];
    const result=[];
    for(let p=start;p<Math.min(start+2,L.plates.length);p++){
      const b=F.source(L,p,layout);
      b.y=Math.min(b.y,F.support(result,b.x,b.r));
      result.push(b);
    }
    return result;
  }
  function table(s,anim,hint){
    const hidden=anim?.move.id??-1,pass=anim?.flow,shift=pass&&anim.t>=pass.start;
    const layout=shift?poses(pass,anim.t):sites(s);
    ctx.save();
    ctx.beginPath();ctx.rect(0,F.lip,W,H-F.lip);ctx.clip();
    ctx.fillStyle=grad(F.lip,F.lip+116,['#32190c','#6d32195c','#36180000']);
    ctx.fillRect(0,F.lip,W,116);
    for(const x of [0,W-18]){
      ctx.fillStyle=grad(F.lip,F.lip+88,['#471f08','#965017','#562509']);
      ctx.fillRect(x,F.lip,18,83);
      segment(x+9,F.lip,x+9,F.lip+80,'#d89846',2);
    }
    if(shift){
      const frame=Math.min(1,(anim.t-pass.start)/pass.span)*(pass.steps.length-1);
      const part=pass.segments.find(v=>frame<v.end+1)||pass.segments[pass.segments.length-1];
      const u=Math.min(1,(frame-part.start)/Math.max(1,part.end-part.start));
      const shelf=[];
      for(const b of part.upcoming){
        const a=part.old.find(o=>o.p===b.p),t=a?u:Math.max(0,(u-.44)/.56);
        const f=t*t*(3-2*t);
        const x=(a?.x??b.x)*(1-f)+b.x*f;
        let y=(a?.y??-b.r-15)*(1-f)+b.y*f;
        y=Math.min(y,F.support(layout,x,b.r),F.support(shelf,x,b.r));
        const preview={...b,x,y};
        shelf.push(preview);
        platter(s,preview,-1,hidden);
      }
    }else{
      for(const b of previews(s,layout))platter(s,b,-1,hidden);
    }
    for(const b of layout){
      if(pass&&b.p===anim.move.removed){
        const t=Math.min(1,Math.max(0,anim.t/pass.start));
        ctx.save();ctx.globalAlpha=1-t*t;
        ctx.translate(b.x,F.lip+b.y*F.ky);ctx.scale(1-t*.15,1-t*.15);ctx.translate(-b.x,-F.lip-b.y*F.ky);
        platter(s,b,-1,hidden,true);ctx.restore();
      }else platter(s,b,hint,hidden,false,anim);
    }
    ctx.fillStyle=grad(F.lip,F.lip+51,['#301205b5','#42190547','#40170700']);
    ctx.fillRect(0,F.lip,W,51);ctx.restore();
    segment(0,F.lip-7,W,F.lip-7,'#f6b362',4);
    segment(0,F.lip-2,W,F.lip-2,'#4c200b',5);
    s.saucers.forEach((id,i)=>{
      if(id===null||(id===hidden&&anim.t>0))return;
      const v=rest(i),t=R.levels[s.level].pieces[id].type;
      if(R.lane(s,t)>=0){
        ctx.save();ctx.shadowColor='#ffce2a';ctx.shadowBlur=22;
        oval(v.x,661+extra,75,44,'#fff4aaab','#fff588',7);ctx.restore();
      }
      if(id===hint)highlight(v.x,v.y,61);
      food(t,v.x,v.y,v.d);
    });
  }
  function artwork(c){
    paintRegion(c,backdrop,0,0,W,299,0,0,W,299);
    paintRegion(c,backdrop,0,541,W,1130,0,541+extra,W,1130);
    paintRegion(c,backdrop,0,305,52,113,0,296,52,412);
    paintRegion(c,backdrop,888,305,53,113,888,296,53,412);
    c.fillStyle='#241411';c.fillRect(46,294,850,415);
    for(let i=0;i<4;i++){
      c.save();c.translate(columns[i],502);c.rotate(i%2===0?Math.PI*.5:-Math.PI*.5);
      paintRegion(c,backdrop,i<2?66:457,i%2===0?309:316,414,108,-207,-106,414,212);
      c.restore();
    }
    const veil=c.createLinearGradient(0,296,0,708);
    veil.addColorStop(0,'#1d110fb0');veil.addColorStop(.53,'#160c0b54');veil.addColorStop(1,'#1b0e0d90');
    c.fillStyle=veil;c.fillRect(43,295,855,413);
    for(const x of [257,470,683]){
      const edge=c.createLinearGradient(x-6,0,x+6,0);
      ['#150d0b','#563829','#a87f66','#452e28','#110907'].forEach((v,j)=>edge.addColorStop(j/4,v));
      c.fillStyle=edge;c.fillRect(x-6,294,12,416);
    }
  }
  let scene;
  try{
    scene=surface&&surface(W,H);
    if(scene)artwork(scene.getContext('2d'));
  }catch(_){scene=null}
  function bamboo(x){
    ctx.save();ctx.translate(x,376);ctx.rotate(Math.PI*.5);
    ctx.shadowColor='#180a06';ctx.shadowBlur=7;ctx.shadowOffsetY=6;
    ctx.beginPath();ctx.moveTo(26,-11);ctx.lineTo(281,-10);ctx.lineTo(322,0);ctx.lineTo(281,10);ctx.lineTo(26,11);ctx.closePath();
    ctx.fillStyle=grad(-10,10,['#884414','#ffe39a','#ffcb70','#db892e','#79380c']);ctx.fill();
    ctx.shadowColor='transparent';ctx.strokeStyle='#49200a';ctx.lineWidth=2;ctx.stroke();
    segment(32,4,282,4,'#fff7c4',3);segment(282,4,312,1,'#ffe690',2);
    for(const h of sockets)segment(h-376,-8,h-378,8,'#a35e2394',3);
    round(0,-18,55,36,8,grad(-18,18,['#78400e','#ca772c','#fee1a0','#ac5919']),'#562306',3);
    segment(8,4,32,4,'#fff4b6',3);
    for(let j=0;j<3;j++)round(34+j*8,-18,9,36,4,grad(-18,18,['#802507','#ff6534','#c52b10','#75140a']),'#611605',1.5);
    ctx.restore();
  }
  function lock(x){
    ctx.save();
    round(x-96,294,192,410,22,'#201716b9','#8d6951',3);
    ctx.globalAlpha=.85;
    ctx.beginPath();ctx.arc(x,336,20,Math.PI,Math.PI*2);
    ctx.strokeStyle='#fff0bb';ctx.lineWidth=10;ctx.stroke();
    round(x-31,333,62,44,9,grad(333,377,['#ffedac','#ffb643']),'#532907',3);
    oval(x,351,6,6,'#602e0b');segment(x,355,x,365,'#602e0b',6);
    ctx.globalAlpha=1;
    ctx.shadowColor='#140703';ctx.shadowBlur=5;ctx.shadowOffsetY=4;
    round(x-44,449,69,52,11,'#fff5ce','#2b150a',4);
    ctx.beginPath();ctx.moveTo(x+23,464);ctx.lineTo(x+46,451);ctx.lineTo(x+46,499);ctx.lineTo(x+23,486);ctx.closePath();
    ctx.fillStyle='#fff5ce';ctx.fill();ctx.strokeStyle='#2b150a';ctx.lineWidth=4;ctx.stroke();
    ctx.shadowColor='transparent';ctx.beginPath();ctx.moveTo(x-18,461);ctx.lineTo(x+4,475);ctx.lineTo(x-18,490);ctx.closePath();
    ctx.fillStyle='#5e351d';ctx.fill();
    ctx.shadowColor='#140703';ctx.shadowBlur=5;ctx.shadowOffsetY=3;font(rewardLabel,x,546,rewardLabel.length>3?34:44,'#fff1ba',700);
    ctx.restore();
  }
  function rod(s,row,anim){
    const x=columns[row];
    if(!s.open[row]){
      ctx.save();ctx.globalAlpha=.45;bamboo(x);ctx.restore();lock(x);return;
    }
    // Keep the old ticket only during the completion flash. Show the new
    // skewer as it arrives even if a plate is still sliding below the grill.
    let exit=0,enter=1;
    if(anim&&anim.move.row===row&&anim.move.complete){
      const elapsed=anim.t-anim.travel;
      if(elapsed>=(anim.calm?120:430)){
        enter=anim.calm?1:1-Math.pow(1-Math.min(1,(elapsed-430)/210),3);
        s=anim.move.n;anim=null;
      }else if(!anim.calm)exit=Math.max(0,(elapsed-215)/215);
    }
    const recipe=s.recipe[row];
    if(!recipe)return;
    const mix=new Set(recipe).size>1;
    const active=anim&&anim.move.row===row;
    const placed=active&&anim.t>=anim.travel;
    const n=R.count(s,row)+(placed?1:0);
    const hold=active?anim.t-anim.travel:0;
    const type=recipe[Math.min(n,2)];
    ctx.save();
    ctx.globalAlpha*=enter*(1-exit);
    round(x-93,292,186,81,35,grad(292,373,['#fff5ce','#ffcf78','#bb6622']),'#612908',4);
    round(x-86,299,172,66,31,grad(299,365,['#fffbdd','#ffe6aa']),'#fff8e4',2);
    oval(x-46,332,43,43,'#fff6db','#ac5c22',4);
    food(type,x-46,332,77);
    font(n+'/3',x+42,331,42,n===3?'#aa3810':'#45210b',900);
    if(n===3){
      const flash=1-Math.min(1,hold/630),light=ctx.createRadialGradient(x,532,20,x,530,208);
      light.addColorStop(0,'rgba(255,174,29,'+(.5*flash)+')');light.addColorStop(1,'#ff910000');
      ctx.fillStyle=light;ctx.fillRect(x-96,377,192,322);
    }
    ctx.beginPath();ctx.rect(x-100,375,200,334);ctx.clip();
    ctx.translate(0,345*(1-enter-exit*exit));
    const bounce=placed&&hold<135?Math.sin(hold/135*Math.PI)*4:0;
    bamboo(x+bounce);
    for(let i=0;i<n;i++){
      const lift=placed&&i===n-1?Math.sin(Math.min(1,hold/145)*Math.PI)*5:0;
      food(recipe[i],x+bounce,sockets[i]-lift,99,(i-1)*.075);
    }
    if(mix&&n<3)for(let i=n;i<3;i++){
      ctx.save();ctx.globalAlpha*=i===n?.93:.73;
      oval(x,sockets[i],36,36,'#2e1615',i===n?'#ffd353':'#e9bd84',4);
      food(recipe[i],x,sockets[i],53);ctx.restore();
    }
    ctx.restore();
  }
  function spark(x,y,t,n){
    if(t<0||t>1)return;
    ctx.save();ctx.globalAlpha=1-t;ctx.lineCap='round';
    for(let i=0;i<n;i++){
      const th=(i*2.399)-1,range=(25+65*t)*(i%2===0?1:.82);
      const mx=Math.cos(th),my=Math.sin(th),ax=x+range*mx,ay=y+range*my-20*t+22*t*t;
      segment(ax,ay,ax+8*mx,ay+8*my,i%3?'#ffdd72':'#fffbe1',5-2*t);
    }
    ctx.restore();
  }
  function moving(s,anim){
    const {move:m,t,travel}=anim,ty=m.type;
    if(m.from>=0&&t===0)return;
    const origin=m.from<0?position(R.levels[s.level].pieces[m.id],s):rest(m.from);
    const dest=m.row>=0?{x:columns[m.row],y:sockets[m.pos],d:99}:rest(m.slot);
    if(t>=travel){
      if(m.row<0)food(ty,dest.x,dest.y,dest.d);
      spark(dest.x,dest.y,(t-travel)/240,m.complete?14:6);
      if(m.complete){
        for(let j=0;j<3;j++)spark(dest.x,sockets[j],(t-travel-65*j)/280,7);
      }
      return;
    }
    const z=Math.min(1,t/travel),u=m.row<0?z:Math.min(1,z/.64);
    const edge=m.row>=0?695:dest.y;
    const slide=m.row>=0?Math.max(0,(z-.64)/.36):0;
    const x=origin.x+(dest.x-origin.x)*(1-(1-u)**2);
    const y=origin.y+(edge-origin.y)*u-Math.min(90,(origin.y-edge)*.2)*Math.sin(Math.PI*u)+(dest.y-edge)*(1-(1-slide)**2);
    const startD=m.from<0?portionSize(R.levels[s.level].pieces[m.id],origin.d):origin.d;
    const d=startD+(dest.d-startD)*u;
    if(slide>0)spark(dest.x,695,slide,5);
    ctx.save();ctx.globalAlpha=.18*(1-u);oval(origin.x,origin.y+5,d*.28,d*.17,'#663307');ctx.restore();
    food(ty,x,y,d,origin.a*(1-u)+Math.sin(u*Math.PI)*.42);
  }
  function paint(s,hint=-1,anim=null){
    if(scene){
      try{ctx.drawImage(scene,0,0)}catch(_){scene=null;artwork(ctx)}
    }else artwork(ctx);
    table(s,anim,hint);
    for(let row=0;row<4;row++)rod(s,row,anim);
    if(anim)moving(s,anim);
  }
  return {paint,position,rest,transition,poses,sites,previews,food,W,H};
}

module.exports=createStall;
