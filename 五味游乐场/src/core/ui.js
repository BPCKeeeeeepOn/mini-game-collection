'use strict';
const {W,H,clamp,pad,TAU,day}=require('./util');
const {frontier,sum,cleared}=require('./profile');
const colors={
 cat:['#4a210f','#8b411f','#ffe7b4','#fff4d8','#f5ad61','#fff2a0','#ffae39','#ec6c19','#92360d','#53d9bd','#138979','#0e4b49','#fff2cf',17],
 sea:['#05264e','#105185','#b9faff','#edffff','#43bfee','#fff4a2','#ffb33e','#f47c23','#994016','#61ecff','#1688ee','#004a9e','#eefcff',28],
 jelly:['#69243c','#973255','#ffe5cd','#fff4dc','#ffbd99','#ffacc0','#ff668f','#e33f77','#99274b','#92f5d0','#29b8a6','#116e67','#fffaf1',26],
 lamp:['#40211a','#87512e','#fff0c8','#fff5dc','#e3ad66','#fff3af','#f7c15c','#d48c26','#843d14','#48b7a8','#157b78','#06413f','#fff0bf',11],
 sky:['#213353','#435880','#fff2ce','#fff4dd','#edc885','#ffec93','#ffba42','#f28b26','#a44813','#4dd1ef','#1b87c8','#174481','#fff8e3',17]
};
function kit(id){
 const [ink,sub,bg,paper,edge,light,mid,low,under,blue,blued,navy,white,curve]=colors[id];
 return {ink,sub,bg,paper,edge,light,mid,low,under,blue,blued,navy,white,curve,
  shade:{cat:'#5f2a13',sea:'#002456',lamp:'#0e2036',jelly:'#94315b',sky:'#173963'}[id],
  primary:id==='jelly'?'#fff8df':ink,
  dark:{cat:'#56270f',jelly:'#8c334b',lamp:'#133041',sea:'#073360',sky:'#18365f'}[id]};
}
function ui(api){
 const M=api.meta,k=kit(M.id),p=api.p,c=p.c;
 const spots=api.buttons;
 function hit(id,x,y,w,h,s){
   if(!id)return;
   spots.push({id,x:x-w*.5,y:y-h*.5,w,h,s:s||id});
 }
 function disk(id,x,y,icon,r=22,kind='dark',desc){
   const down=api.press===id;
   hit(id,x,y,Math.max(45,r*2),Math.max(45,r*2),desc);
   p.tr(x,y+(down?2:0),0,down?.945:1);
   const paper=kind==='paper',on=kind==='active';
   const fill=paper?k.paper:on?k.mid:k.dark;
   p.disk(0,3,r+1,k.ink);p.disk(0,0,r,p.vert(-r,r*2,paper?k.paper:on?k.light:k.sub,fill),paper?k.sub:k.edge,1.6);
   p.arc(0,.5,r-3,3.7,5.48,'#ffffff70',1.5);
   p.icon(icon,0,0,r*1.03,paper||on?k.ink:k.white);p.end()
 }
 function btn(id,title,x,y,w,h,kind='main',icon='',disable=false,txtSize=0){
   const down=api.press===id&&!disable;
   if(!disable)hit(id,x,y,w,Math.max(44,h),title);
   p.tr(x,y+(down?3:0),0,down?.975:1);
   const main=kind==='main',alt=kind==='alt',dark=kind==='dark';
   const r=Math.min(k.curve,.45*h),d=h>50?5:3;
   const base=disable?'#947c72':main?k.under:alt?k.navy:dark?k.ink:k.sub;
   const light=disable?'#e1d5c7':main?k.light:alt?k.blue:dark?k.sub:'#fffdf2',
     lower=disable?'#c7bbaa':main?k.low:alt?k.blued:dark?k.dark:k.bg,
     tcol=disable?'#806c60':main?k.primary:alt||dark?'#fffef2':k.ink;
   p.box(-w/2-1,-h/2+d,w+2,h,r,base,'#361d2547',1.5);
   p.box(-w/2,-h/2,w,h,r,p.vert(-h/2,h,light,main&&!disable?k.mid:lower,lower),base,1.6);
   p.box(-w/2+2,-h/2+2,w-4,h-4,r-2,null,'#fffde478',1.2);
   p.line(-w*.5+r,-h*.5+4,w*.5-r,-h*.5+4,'#fffef6a3',1.8);
   if(main&&!disable&&h>=52){
    p.sparkle(-w*.42,1,8,'#fff9c3');
    p.sparkle(w*.42,-1,8,'#fff9c3');
   }
   const sz=txtSize||(h>=60?24:h>=50?19:h<40?15:16);
   const wid=Math.min(w-19,(String(title).length+(icon?1.42:0))*sz);
   if(icon)p.icon(icon,-wid*.5+sz*.5,-.3,sz*1.16,tcol);
   p.text(title,icon?sz*.69:0,.5,sz,tcol,800,'center',w-(icon?sz*1.7:0)-(main&&h>=52?50:16),main&&!disable&&M.id==='jelly'?k.under:'',2.6);
   p.end()
 }
 function plaque(x,y,w,h=34,col=k.dark){
   p.box(x-w/2,y-h/2+2,w,h,h*.38,'#10062645');
   p.box(x-w/2,y-h/2,w,h,h*.38,col,k.edge,1.3);
   p.box(x-w/2+2.5,y-h/2+2.5,w-5,h-5,h*.36,null,'#ffffff24',.95);
 }
 function tag(s,x,y,w=170,h=33,size=16){
  plaque(x,y,w,h);p.text(s,x,y+.5,size,k.white,700,'center',w-15)
 }
 function message(s,y=712,width=372){
  if(!s)return;
  const bg=M.id==='jelly'?'#fff6f0ed':M.id==='sky'?'#153967e8':M.id==='lamp'?'#102438df':M.id==='sea'?'#063369e6':'#532410dc';
  p.box((W-width)/2,y-18,width,36,18,bg,M.id==='jelly'?'#f594ac':'#fff1c351',1);
  p.text(s,216,y+.5,16,M.id==='jelly'?k.ink:'#fff8dc',700,'center',width-20);
 }
 function stats(items,y=111){
  const gap=9,span=384,n=items.length,w=(span-gap*(n-1))/n;
  for(let i=0;i<n;i++){
   let [name,value,icon]=items[i],x=24+(w+gap)*i+w*.5;
   plaque(x,y,w,46);
   if(icon)p.icon(icon,x-w*.5+21,y,20,k.light);
   p.text(name,x+(icon?10:0),y-9.5,11.7,k.white,500,'center',w-16);
   p.text(value,x+(icon?10:0),y+8,18,k.white,800,'center',w-(icon?40:15));
  }
 }
 function header(){
  disk('pause',36,38,'pause',22,'dark','暂停');
  disk('mute',396,38,!api.db.muted&&(api.db.sound||api.db.music)?'sound':'muted',22,'dark','声音');
  const s=api.bonus?M.extra:'第 '+(api.n+1)+' 关   ·   '+M.chapters[Math.floor(api.n/6)];
  tag(s,216,38,238,42,18)
 }
 function paper(x,y,w,h){
  const r=k.curve+4;
  p.box(x-1,y+6,w+2,h,r,k.sub,k.ink,2);p.box(x,y,w,h,r,p.vert(y,h,k.paper,k.bg),k.edge,3);
  p.box(x+6,y+6,w-12,h-12,r-5,null,k.sub+'4b',1.35);
  for(const a of [x+17,x+w-17])for(const b of [y+17,y+h-17])p.disk(a,b,2.5,k.edge,k.sub,1);
 }
 function veil(heavy=false){
   p.fill(0,0,432,864,heavy?'#130e27ab':'#16091582')
 }
 function stars(x,y,amount,r=23,dx=54,all=3){
   for(let j=0;j<all;j++){
    const k=j-(all-1)/2;
    p.star(x+k*dx,y+Math.abs(k)*r*.2,r*(k===0?1.09:1),j<amount,0,0,k*.13)
   }
 }
 function bar(x,y,w,h,f,col='#ffbe45'){
  p.box(x,y,w,h,h/2,'#0b162b94');if(f>0)p.box(x+1,y+1,Math.max(h-2,(w-2)*clamp(f,0,1)),h-2,h/2,col);
 }
 function home(t){
   const a=api.db,all=cleared(a),runs=a.runs;
   const title=runs[a.current]?'继续第 '+(a.current+1)+' 关':all===30?'重温关卡':all?'第 '+(a.current+1)+' 关   '+M.play:M.play;
   p.fill(0,523,432,341,p.vert(523,341,'rgba(16,9,22,0)',k.shade+'38',k.shade+'d9'));
   disk('settings',36,40,'tune',21,'dark','设置');disk('help',396,40,'help',21,'dark','玩法');
   const y=614;plaque(216,y,220,36);
   p.star(142,y,12,true);p.text(sum(a)+' / 90',185,y+.5,15,k.white);
   p.line(224,y-8,224,y+8,k.edge+'86',1.35);
   p.text('已过 '+all+' 关',269,y,15,k.white);
   btn('play',title,216,684,286,66,'main','play');
   btn('map','选关',145,765,132,53,'paper','grid');
   btn('bonus',M.extra,290,765,142,53,'alt',M.daily?'day':'infinite',false,17);
   const ext=a.challenge;
   let line=M.tag;
   if(M.daily&&ext.stamp===day()&&ext.stars)line='今日挑战已通关   ·   获得 '+ext.stars+' 颗星';
   else if(!M.daily&&ext.score)line=M.extra+'最高纪录   '+ext.score;
   p.text(line,216,830,15,'#fff9e5',700,'center',390,k.shade,3);
 }
 function map(){
   const a=api.db,u=frontier(a);veil(true);
   disk('home',36,42,'back',21,'dark','回首页');
   p.text('选择关卡',216,43,26,k.white,800,'center',254,k.shade,4);
   p.star(344,40,11);p.text(sum(a)+'/90',382,42,14,k.white);
   for(let j=0;j<5;j++){
    const top=90+j*142;
    paper(13,top,406,122);
    const total=a.stars.slice(j*6,j*6+6).reduce((v,b)=>v+b,0);
    p.text(pad(j+1)+'   '+M.chapters[j],34,top+26,18,k.ink,800,'left',230);
    if(total===18)p.icon('medal',309,top+24,20,k.low);
    p.star(337,top+25,10,total>0);p.text(total+' / 18',372,top+26,14,k.sub);
    for(let i=0;i<6;i++){
      const n=j*6+i,cx=56+i*64,cy=top+78,locked=n>u,current=n===a.current;
      if(!locked)hit('lv'+n,cx,cy,58,65,'第 '+(n+1)+' 关');
      p.box(cx-27,cy-27,54,58,13,locked?'#5e485818':current?k.under:k.navy);
      p.box(cx-27,cy-30,54,57,13,locked?'#a6948730':current?p.vert(cy-30,54,k.light,k.mid):p.vert(cy-30,54,k.blue,k.blued),locked?'#46322829':current?k.under:k.navy,1.5);
      if(locked)p.icon('lock',cx,cy,21,'#6d5a568c');
      else{
        p.text(n+1,cx,cy-7.5,22,current?k.primary:'#fff',800,'center',45);
        stars(cx,cy+11,a.stars[n],6.95,14.5);
        if(a.runs[n])p.disk(cx+21,cy-25,4.4,'#e43341','#ffe1a2',1.2);
      }
    }
   }
   p.text(cleared(a)===30?'全章通关，回去挑战满星吧':'过关解锁下一关，红点表示有未完成的进度',216,826,14,k.white,600,'center',385);
 }
 function modal(title,sub,y=178,h=490){
  veil(true);paper(36,y,360,h);plaque(216,y+16,247,54,k.dark);
  p.text(title,216,y+16,24,k.white,800,'center',230);
  if(sub)p.text(sub,216,y+73,15,k.sub,600,'center',315);
 }
 function pause(){
  modal('歇一会儿',api.bonus?M.extra:'第 '+(api.n+1)+' 关   ·   '+M.chapters[Math.floor(api.n/6)],194,460);
  btn('resume','继续游戏',216,329,249,57,'main','play');
  btn('again','重新开始',216,400,249,49,'alt','again');
  btn('help','玩法',152,466,120,47,'paper','help');btn('settings','设置',282,466,120,47,'paper','tune');
  btn('map','选关',152,533,120,47,'paper','grid');btn('home','首页',282,533,120,47,'paper','home');
  p.text(api.dbNotice||'离开时自动保存本局',216,606,14,k.sub,500,'center',303);
 }
 function settings(){
   modal('游戏设置',M.title,205,445);
   let n=0;
   for(const [key,title]of [['sound','游戏音效'],['music','背景音乐'],['calm','减少动态效果']]){
    const y=346+n++*72,active=api.db[key]&&(key==='calm'||!api.db.muted);
    p.text(title,75,y,18,k.ink,700,'left');
    p.box(254,y-19,95,38,19,active?k.blued:'#948478');
    p.disk(active?330:274,y,15.5,'#fff7de');
    p.text(active?'开':'关',active?285:319,y,16,'#fff');hit(key,216,y,315,62,title);
   }
   btn('close','知道了',216,580,213,53,'main');
 }
 function help(){
   modal('怎么玩',M.title,143,578);
   for(const [i,item] of M.tips.entries()){
    const y=260+i*94;
    p.disk(74,y,13,k.sub);p.text(i+1,74,y,14,k.white);
    p.text(item[0],98,y,18,k.ink,800,'left',260);
    for(const [j,line] of item.slice(1).entries())p.text(line,77,y+28+j*22,15,k.sub,500,'left',286);
   }
   p.text(M.starRule,216,567,14,k.sub,700,'center',312);
   btn('close','明白了',216,651,232,57,'main','ok');
 }
 function finish(){
  const f=api.result,won=f.won,bonus=api.bonus;
  const rec=bonus&&!M.daily;
  const final=!bonus&&won&&api.n===29;
  modal(final?'全章通关':rec?'本轮纪录':won?M.cheer:'再试一次',bonus?M.extra:'第 '+(api.n+1)+' 关  ·  '+M.chapters[Math.floor(api.n/6)],163,541);
  if(rec){p.text(f.score,216,306,57,k.ink,800);p.text('最高纪录  '+api.db.challenge.score,216,355,17,k.sub)}
  else if(won){stars(216,310,f.stars,34,80);p.text(f.line||'',216,381,20,k.ink,700,'center',303)}
  else{p.img(M.mascot,216,304,105,90);p.text(f.line||'再试一次',216,379,21,k.ink,700,'center',309)}
  let comment=f.detail||(won?'已解锁下一关':'换个思路再挑战一次');
  if(final)comment='三十关完成，共收集 '+sum(api.db)+' 颗星';
  p.text(comment,216,416,15,k.sub,600,'center',304);
  const recover=!won&&!rec&&api.game.canUndo&&api.game.canUndo();
  const primary=final?'map':won&&!bonus?'next':recover?'rescue':'again';
  btn(primary,final?'查看星章':won&&!bonus?'下一关':recover?'撤回上一步':'再来一局',216,493,260,62,'main',recover?'undo':primary==='again'?'again':'play');
  if(primary!=='again')btn('again','重玩',148,579,123,48,'alt','again');
  else btn('map','选关',148,579,123,48,'alt','grid');
  btn('home','首页',284,579,123,48,'paper','home');
  if(!rec)p.text(bonus?'每日挑战   ·   '+api.today:'本关最佳   '+(api.db.best[api.n]!=null?api.db.best[api.n]+M.unit:'暂无记录'),216,653,15,k.sub);
  else p.text(f.line||M.tag,216,653,15,k.sub);
 }
 function bottom(actions,y=807){
  const gap=11,w=(382-gap*(actions.length-1))/actions.length;
  for(const [i,a] of actions.entries()){
   btn(a[0],a[1],25+w*.5+i*(w+gap),y,w,51,a[2]||'paper',a[3]||'',!!a[4],a[5]||16.5)
  }
 }
 function ambient(t,which){
   if(api.db.calm)return;
   const count=which?18:12;
   for(let i=0;i<count;i++){
    const x=(i*271.9+14*Math.sin(t*.74+i))%450,y=899-((t*(12+(i%5)*5)+91*i)%940);
    const r=2+3*(i%4)/3;const a=.45+.34*Math.sin(t*1.6+i*4);
    p.alpha(a);
    if(M.id==='sea'||M.id==='jelly'){
     p.disk(x,y,r+2,'#b3edff1f','#e8fcff82',1);p.oval(x-r*.42,y-r*.43,1.7,1.2,'#ffffffbc');
    }else if(M.id==='lamp'){
     p.glow(x,y,r*3);p.disk(x,y,1.9,'#fff3ac');
    }else p.sparkle(x,y,r+1,k.paper,i+t);
    p.end();
   }
 }
 return {k,disk,btn,bar,stars,hit,tag,ambient,plaque,home,map,help,settings,header,finish,paper,veil,pause,message,stats,bottom};
}
module.exports={ui};
