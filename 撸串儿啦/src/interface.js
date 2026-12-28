'use strict';
const {ink,backdrop}=require('./shapes');
const {available}=require('./save');
const W=941,H=2052;
const papers=['#fff7d9','#ffe7b0','#ffda96'];
function fit(view,mode='home'){
  const top=Math.max(0,view.top||0),bottom=Math.max(0,view.bottom||0),left=Math.max(0,view.left||0),right=Math.max(0,view.right||0);
  const safeWidth=view.width-left-right,safeHeight=view.height-top-bottom;
  const trim=mode==='play'&&safeHeight/safeWidth<1.83?140:0,h=H-trim;
  const sx=Math.min(safeWidth/W,safeHeight/(h*(trim?.815:.84))),sy=Math.min(safeHeight/h,sx*1.075);
  return {sx,sy,trim,x:left+(safeWidth-W*sx)/2,y:top+(safeHeight-h*sy)/2-trim*sy};
}
function createUI(c,art,R,home,stall){
  const {rect,circle,fade,text,path,star,icon}=ink(c);
  let buttons=[],p,ui,time;
  const add=(id,x,y,w,h,label,disabled=false)=>{
    if(!disabled)buttons.push({id,x,y,w,h,label});
  };
  function button(id,label,x,y,w,h,kind='wood',glyph='',disabled=false){
    const pressed=id===ui.pressed,primary=kind==='sun',fresh=kind==='jade',red=kind==='red',light=kind==='paper';
    const skin=primary?['#fff4b6','#ffd24b','#f89920']:fresh?['#51c9b1','#168d7e','#116255']:red?['#ff8952','#f05025','#be2d13']:light?papers:['#ba6934','#97441c','#6b260e'];
    const inkColor=primary?'#722605':light?'#843412':'#fff5d1';
    c.save();if(disabled)c.globalAlpha=.58;
    c.translate(0,pressed?6:0);
    const r=Math.min(52,h*.36);
    rect(x,y+(pressed?2:10),w,h,r,'#46170c','#41170c',6);
    rect(x,y,w,h,r,fade(y,h,...skin),primary?'#7d3108':'#56240c',6);
    rect(x+6,y+5,w-12,h-12,r-5,null,primary||light?'#fff9d2':'#ffce828e',3);
    if(primary&&w>440){
      path([[x+36,y+21],[x+w-36,y+21]],null,'#ffffd449',5);
      for(let z of [x+43,x+w-43])circle(z,y+h/2,9,'#c97115','#ffeca5',3);
    }
    const size=Math.min(61,h*.405,(w-(glyph?92:44))/Math.max(2,label.length));
    const gap=glyph?size*1.34:0;
    c.font='bold '+size+'px "PingFang SC","Microsoft YaHei","Heiti TC",sans-serif';
    const mid=x+w/2+gap/2;
    if(glyph)icon(glyph,mid-c.measureText(label).width/2-gap*.62,y+h*.51,size*1.07,inkColor);
    text(label,mid,y+h*.515,size,inkColor,800,'center',primary||light?'':'#45200c',w-24-gap);
    c.restore();add(id,x-2,y-4,w+4,h+14,label,disabled);
  }
  function roundButton(id,glyph,x,y,title,r=53){
    const pressed=ui.pressed===id;
    circle(x,y+6,r,'#411804','#421507',4);circle(x,y+(pressed?4:0),r,fade(y-r,r*2,'#b85f29','#60230c'),'#471505',4);
    circle(x,y,r-6,null,'#ffcd80',3);
    icon(glyph,x,y+(pressed?4:0),r*1.18,'#fff1b9');
    add(id,x-r-12,y-r-12,2*r+24,2*r+24,title);
  }
  function stars(x,y,r,value){
    for(let i=0;i<3;i++)star(x+(i-1)*r*2.37,y+(i===1?-r*.17:0),r*(i===1?1.1:1),i<value);
  }
  function paper(x,y,w,h){
    rect(x,y+14,w,h,47,'#491d0b','#331307',8);
    rect(x,y,w,h,47,fade(y,h,...papers),'#8d401d',8);
    rect(x+12,y+12,w-24,h-24,35,null,'#dd9655',3);
    for(let a of [x+38,x+w-38])for(let b of [y+39,y+h-39])circle(a,b,8,'#a85422','#fff2be',2.5);
  }
  function banner(str,y=265){
    const w=Math.min(864,Math.max(323,str.length*52+96));
    rect((W-w)/2,y-52,w,104,47,fade(y-53,98,'#cb4e26','#9d2717'),'#63200e',6);
    rect((W-w)/2+8,y-44,w-16,88,39,null,'#f2b35b',2);
    text(str,W/2,y,51,'#fff0af',800,'center','#691904',w-55);
  }
  function homeScreen(){
    const imageH=1692;
    c.drawImage(home,0,0,W,imageH);
    c.drawImage(home,0,Math.floor(home.height*.839),home.width,Math.floor(home.height*.16),0,imageH-3,W,H-imageH+3);
    c.fillStyle=fade(1450,602,'#42110000','#42170039','#26090083');c.fillRect(0,1450,W,602);
    if(!p.prefs.calm){
      for(let i=0;i<11;i++){
        const u=((time/3090+i*.16)%1),x=78+(i*237)%778+24*Math.sin(u*6+i),y=1065+i*4-u*380;
        c.save();c.globalAlpha=.8*Math.sin(u*Math.PI);circle(x,y,4+i%4,'#ffe190');c.restore();
      }
    }
    roundButton('settings','settings',76,76,'设置');
    const cur=p.current,L=R.levels[cur],all=p.stars.every(Boolean);
    const caption=all?'全 30 关已通关':'第 '+(cur+1)+' 关   '+L.label;
    rect(231,1207,479,92,45,'#431d0fdb','#da8546',4);
    text(caption,W/2,1252,43,'#ffe8ae',700);
    button('start',p.runs[cur]?'继续穿串':all?'再来一炉':cur===0&&!p.stars[0]?'开始营业':'接着闯关',123,1345,695,171,'sun','play');
    button('map','选关',99,1588,353,130,'jade','map');
    button('book','玩法',490,1588,353,130,'paper','book');
    const cleared=p.stars.filter(Boolean).length;
    rect(108,1800,725,142,36,'#381709c5','#d48e48',3);
    star(173,1870,37);text(p.stars.reduce((a,b)=>a+b,0)+' / 90',225,1872,42,'#ffde8a',800,'left');
    path([[432,1828],[432,1914]],null,'#dc9651',3);
    text('已过 '+cleared+' / 30 关',636,1871,42,'#fff2c7',700);
    if(ui.notice)text(ui.notice,W/2,1997,33,'#fff3dd',600,'center','#561804',892);
  }
  function menuBase(title){
    backdrop(c,stall,0,0,941,266,0,0,941,266);
    backdrop(c,stall,0,758,941,913,0,266,W,H-266);
    c.fillStyle=fade(263,H-263,'#43200da1','#39120a51','#390e0bb5');c.fillRect(0,263,W,H-263);
    roundButton('home','back',78,80,'返回首页');banner(title,286);
  }
  function map(){
    menuBase(ui.review?'自由选关':'夜市闯关');
    const page=ui.page,top=ui.review?29:available(p);
    const ch=R.chapters[page],rated=p.stars.slice(page*6,page*6+6).reduce((a,b)=>a+b,0);
    paper(45,389,851,1430);
    text('第 '+(page+1)+' 站  ·  '+ch,W/2,484,56,'#7a260e',900);
    star(345,578,30);text(rated+' / 18',472,579,42,'#86431b',800);
    for(let i=0;i<6;i++){
      const n=page*6+i,l=R.levels[n],done=p.stars[n],locked=n>top,now=n===(ui.review?p.current:top)&&!done;
      const x=88+(i%2)*395,y=674+Math.floor(i/2)*347;
      const tone=locked?['#e5ccaa','#dabab0']:now?['#fff7d4','#ffd26c']:['#fffbec','#fbdba7'];
      rect(x,y+9,369,310,30,'#a25b2d');
      rect(x,y,369,310,30,fade(y,310,...tone),now?'#bc3c0e':locked?'#be9b6b':'#c97c34',now?8:4);
      if(locked){icon('lock',x+61,y+67,62,'#8a5d40')}
      else art.food(l.lanes[0][0][0],x+68,y+67,88);
      text('第 '+(n+1)+' 关',x+223,y+67,46,locked?'#775638':'#782605',850);
      text(l.label,x+185,y+152,41,locked?'#7b5735':'#66321a',650);
      if(done)stars(x+185,y+237,39,done);
      else{
        const word=locked?'待开启':p.runs[n]?'继续':'开 始';
        rect(x+73,y+204,224,71,32,locked?'#d1ac80':'#167766');
        text(word,x+185,y+238,36,locked?'#654225':'#fff4d1');
      }
      add('level:'+n,x,y,369,315,'第 '+(n+1)+' 关 '+l.label);
    }
    if(ui.notice)text(ui.notice,W/2,1757,36,'#9f371d',700,'center','',770);
    else text(ui.review?'试玩进度独立，关闭后不保留':'通关得一星，不用提示和撤回各加一星',W/2,1757,33,'#83401e',650);
    pager(page,5);
  }
  function pager(page,end){
    button('prev','上一页',58,1875,285,114,'wood','back',page===0);
    text((page+1)+' / '+end,W/2,1936,46,'#fff3d4',800,'center','#49200e');
    button('next','下一页',598,1875,285,114,'jade','next',page===end-1);
  }
  function stamp(kind,x,y){
    const special=({ice:'ice',wheel:'wheel',coal:'coal',lid:'lock'})[kind];
    if(special){
      const col={ice:'#2b91b8',wheel:'#d78613',lid:'#605145',coal:'#b3401b'};
      circle(x,y,64,col[kind],'#833915',5);icon(special,x,y,86);
    }else{
      const items=kind==='pair'?[6,1,6]:kind==='trio'?[7,4,1]:[0,0,0];
      path([[x-132,y],[x+132,y]],null,'#ad5819',15);
      for(let j=0;j<3;j++)art.food(items[j],x+(j-1)*83,y,83);
    }
  }
  const helpPages=[
    [['tap','穿一串','按签头图案选食材，三块穿满一串。','同盘有相同食材，也要逐块点。'],
     ['tray','小碟暂存','小碟里的食材轮到时会自动上签。','五碟都满又无法上签，就要撤回。'],
     ['plate','滑动补盘','盘子清空后，架下空位大就多补几盘。','第 2 关起，点「看单」预览串和盘。']],
    ['lid','pair','ice'],['wheel','trio','coal']];
  function book(){
    menuBase('穿串手册');
    for(let i=0;i<3;i++){
      let tag=helpPages[ui.page][i],k=typeof tag==='string'?tag:tag[0];
      const [title,a,b]=typeof tag==='string'?R.book[k]:tag.slice(1);
      const y=408+470*i;paper(59,y,823,410);
      if(k==='tray'||k==='plate'){
        const x=253;
        circle(x,y+116,72,'#fffcdf','#227266',5);circle(x,y+116,60,null,'#4e9984',3);
        if(k==='tray')art.food(5,x,y+116,102);
        else{art.food(0,x-27,y+96,60);art.food(1,x+24,y+100,60);art.food(2,x,y+143,60)}
      }else stamp(k,245,y+120);
      text(title,588,y+119,57,'#8c2e10',800);
      path([[112,y+212],[830,y+212]],null,'#d69955',3);
      text(a,W/2,y+266,39,'#542c13',650,'center','',750);
      text(b,W/2,y+330,39,'#542c13',650,'center','',750);
    }
    pager(ui.page,3);
  }
  function settings(){
    menuBase('摊位设置');paper(65,479,811,1034);
    const option=[['sound','音效','点按、穿签和收盘'],['music','音乐','夜市小调'],['calm','减少动态','缩短滑盘与穿签动画']];
    for(let i=0;i<3;i++){
      const [key,title,sub]=option[i],y=578+290*i,on=p.prefs[key];
      text(title,141,y+58,54,'#743015',850,'left');text(sub,141,y+147,36,'#875030',500,'left');
      button('pref:'+key,on?'已开':'已关',580,y+29,218,116,on?'jade':'wood');
      if(i<2)path([[132,y+232],[810,y+232]],null,'#daac7c',3);
    }
    text(ui.saveFailed?'进度暂时保留在本次游戏':'闯关记录自动保存在本机',W/2,1648,37,'#ffeab9',650,'center','#40170a');
    button('goHome','回到首页',196,1782,549,140,'sun','home');
  }
  function play(trim){
    art.paint(ui.s,ui.hint,ui.turn);
    if(trim){
      backdrop(c,stall,0,1451,941,130,0,trim,W,128);
      c.fillStyle='#3a170cc4';c.fillRect(0,trim,W,128);
    }
    roundButton('pause','pause',77,trim?201:78,'暂停');
    roundButton('sound',p.prefs.sound?'sound':'mute',W-77,trim?201:78,'切换音效');
    const l=R.levels[ui.s.level];
    const score=R.made(ui.s)+(ui.turn&&ui.turn.reached&&ui.turn.move.complete?1:0);
    const text1='第 '+l.id+' 关   ·   '+score+' / '+l.total+' 串';
    const x=l.coal?369:W/2;
    const center=trim?199:236;
    rect(x-232,center-34,464,70,33,'#362015ed','#edaf62',4);
    text(text1,x,center,39,'#fff2bf',800);
    if(l.coal){
      const left=Math.max(0,l.coal-ui.s.parked);
      rect(615,center-33,189,69,32,'#7a2e13','#e8ae56',4);
      icon('coal',654,center+1,45);text('炭 '+left,739,center+1,38,'#ffeaad');
    }
    for(let i=2;i<4;i++)if(!ui.s.open[i])add('unlock:'+i,478+(i-2)*213,284,201,419,'解锁第 '+(i+1)+' 根签');
    rect(-6,1834,W+12,H-1829,0,fade(1834,218,'#873e16','#461709'));
    path([[0,1836],[W,1836]],null,'#ffc172',4);
    text(ui.notice||ui.line,470,1881,38,ui.notice?'#ffe385':'#fff0c4',700,'center','#54240e',875);
    if(l.num===0){
      button('undo','撤回',29,1931,278,98,'wood','undo',!ui.canUndo);
      button('hint','提示',332,1931,278,98,'sun','bulb');
      button('retry','重来',635,1931,278,98,'wood','again');
    }else{
      button('undo',ui.freeSteps?'免费撤回':'撤回',26,1931,207,98,'wood',ui.freeSteps?'':'undo',!ui.canUndo);
      button('orders','看单',253,1931,207,98,'jade','book');
      button('hint','提示',480,1931,207,98,'sun','bulb');
      button('retry','重来',707,1931,207,98,'wood','again');
    }
    if(ui.modal)dialog(l);
  }
  function orders(l){
    const s=ui.s,rows=s.recipe.map((v,i)=>v?i:-1).filter(i=>i>=0);
    const queue=l.plates.slice(s.next,s.next+3);
    const h=613+rows.length*125+Math.max(1,queue.length)*137;
    const top=(H-h)/2+44;
    paper(57,top,W-114,h);banner('备料单',top+5);
    const waiting=s.reserve[0].length+s.reserve[1].length;
    const heading=!waiting?'穿完眼前的串就过关':waiting===1?'还剩一串，哪根签先满就接哪根':'先穿完哪根签，下一串是什么？';
    text(heading,W/2,top+116,41,'#782a0c',800);
    let y=top+224;
    for(const r of rows){
      const ticket=R.nextTicket(s,r);
      rect(106,y-53,729,106,29,'#fff8e3','#dca461',3);
      rect(121,y-39,184,78,23,'#116d60');
      text('第 '+(r+1)+' 签',213,y,40,'#fff6d4',800);
      if(ticket){
        path([[372,y],[764,y]],null,'#b25b20',10);
        ticket.forEach((t,j)=>art.food(t,435+j*128,y,91));
      }else text('最后一串',562,y,39,'#91501c',650);
      y+=125;
    }
    path([[109,y-28],[832,y-28]],null,'#d49455',3);
    text('按顺序补盘，空位大时连补',W/2,y+40,43,'#782a0c',800);
    y+=151;
    if(!queue.length){text('盘子已经上齐啦',W/2,y,40,'#91501c',650);y+=137}
    for(const [index,plate] of queue.entries()){
      const p=s.next+index,locked=R.lid(s,p);
      rect(106,y-58,729,116,26,'#fff8e3','#dca461',3);
      const kind=locked?'盖 '+locked:l.wheels.includes(p)?'转盘':l.ice[p]!==undefined?'冰盘':'';
      text(['下一盘','第 2 盘','第 3 盘'][index],206,kind?y-22:y,37,'#76270b',800);
      if(kind)text(kind,206,y+27,33,l.ice[p]!==undefined?'#175282':'#a44a19',700);
      plate.forEach((o,j)=>{
        const x=565+(j-(plate.length-1)/2)*101;
        if(l.ice[p]===j)rect(x-46,y-47,92,94,15,'#a9eaff','#2187b9',4);
        if(l.wheels.includes(p)&&j===0)circle(x,y,47,'#ffe6a0','#eb9918',6);
        art.food(o.type,x,y,85);
      });
      y+=137;
    }
    text('看单不扣星',W/2,top+h-236,37,'#8a491e',650);
    button('closeOrders','回去穿串',202,top+h-174,537,116,'sun','play');
  }
  function dialog(l){
    buttons=[];const type=ui.modal,won=type==='won',final=won&&l.num===29;
    const lost=type==='lost',lesson=type==='lesson',pending=type==='reward',ask=type==='confirm';
    c.fillStyle='rgba(30,12,5,.66)';c.fillRect(0,0,W,H);
    if(type==='orders'){orders(l);return}
    if(lesson){
      const [t,a,b]=R.book[l.teach];
      paper(78,622,785,797);banner(t,631);
      stamp(l.teach,W/2,827);
      text(a,W/2,991,43,'#592409',700,'center','',705);
      text(b,W/2,1070,41,'#7e4624',650,'center','',705);
      button('resume','知道了',203,1198,535,137,'sun','play');return;
    }
    if(pending){paper(75,846,791,326);text('正在准备视频',W/2,1009,52,'#75240c');return}
    if(ask){
      paper(75,696,791,645);banner('本关重来？',705);
      text('本局的竹签和盘子会重新摆放',W/2,926,43,'#713116');
      text('已获得的星星会保留',W/2,1006,39,'#8a4b23',550);
      button('resume','继续',147,1130,291,124,'wood');button('restart','重来',500,1130,291,124,'sun');return;
    }
    paper(77,496,787,1084);
    banner(won?(final?'夜市串王！':'串好啦！'):lost?(ui.s.cause==='coal'?'炭火用完啦':ui.s.cause==='full'?'小碟满啦':'暂时卡住了'):'歇一歇',505);
    text('第 '+l.id+' 关  ·  '+l.label,W/2,668,49,'#762b0c',800);
    if(won){
      stars(W/2,842,81,ui.rating);
      const closing=l.id%6===0&&!ui.review,chapterName=R.chapters[l.chapter+1];
      const summary=closing?(final?'三十关完成，夜市收摊！':'下一站  ·  '+chapterName):'共穿好 '+l.total+' 串  ·  暂存 '+ui.s.parked+' 次';
      text(summary,W/2,1020,43,'#7e3b19');
      text(ui.rating===3?'没用提示和撤回，三星到手！':'不用提示和撤回，各多得一星',W/2,1100,36,'#915225',600);
      button(final?'map':'advance',final?'查看成绩':'下一关',174,1190,593,136,'sun','next');
      button('restart','再玩一次',152,1398,304,108,'wood','again');
      button('home','首页',482,1398,304,108,'jade','home');
    }else if(lost){
      art.food(5,327,835,130,-.18);art.food(0,467,830,156);art.food(2,619,838,130,.17);
      text(ui.s.cause==='coal'?'暂存超出了本关的炭火预算':'先撤回，再换一块试试',W/2,1032,42,'#774022');
      button('undo','撤回一步',172,1174,597,138,'sun','undo');
      button('restart','重来',152,1398,304,108,'wood','again');button('home','首页',482,1398,304,108,'jade','home');
    }else{
      const feature=l.features.length?l.features.map(k=>R.book[k][0]).join(' · '):'每次点一块，穿满三块换新签';
      text(feature,W/2,772,36,'#8b3c19',700,'center','',700);
      text('木架待补 '+R.waiting(ui.s)+' 盘   ·   已穿 '+R.made(ui.s)+' 串',W/2,856,37,'#864720',600);
      button('resume','继续穿串',164,955,613,133,'sun','play');
      button('handbook','玩法',154,1153,301,122,'wood','book');
      button('map','选关',486,1153,301,122,'jade','map');
      button('settings','设置',154,1330,301,122,'wood','settings');
      button('home','首页',486,1330,301,122,'jade','home');
      text(ui.saveFailed?'进度暂时保留在本次游戏':'本局进度已保留',W/2,1519,32,'#834828',550);
    }
  }
  function render(model,now,view){
    ui=model;p=ui.save;time=now;buttons=[];
    const f=fit(view,ui.mode);
    c.save();c.fillStyle='#29120b';c.fillRect(0,0,view.width,view.height);
    const margin=f.y+f.sy*f.trim;
    if(margin>0){
      const img=ui.mode==='home'?home:stall;
      if(f.trim)backdrop(c,img,0,1452,941,3,f.x,0,W*f.sx,margin+1);
      else c.drawImage(img,0,0,img.width,3,f.x,0,W*f.sx,margin+1);
      c.fillStyle=fade(0,margin,'#321206c9',f.trim?'#3a170cc4':'#32120600');c.fillRect(f.x,0,W*f.sx,margin);
    }
    const base=f.y+f.sy*H;
    if(view.height>base){
      backdrop(c,stall,0,1350,941,112,f.x,base-1,W*f.sx,view.height-base+1);
      c.fillStyle='#310d03bc';c.fillRect(f.x,base,W*f.sx,view.height-base);
    }
    c.translate(f.x,f.y);c.scale(f.sx,f.sy);
    c.beginPath();c.rect(0,f.trim,W,H-f.trim);c.clip();
    if(ui.mode==='home')homeScreen();
    else if(ui.mode==='map')map();
    else if(ui.mode==='book')book();
    else if(ui.mode==='settings')settings();
    else play(f.trim);
    c.restore();
    return buttons;
  }
  return {render};
}
module.exports={createUI,fit,W,H};
