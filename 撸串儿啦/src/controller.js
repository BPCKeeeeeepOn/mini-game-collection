'use strict';
const {createRules}=require('./rules');
const levels=require('./levels');
const {storage,available}=require('./save');
const {fit,createUI}=require('./interface');
const createStall=require('./paint');
const Flow=require('./flow');
const R=createRules(levels);
const currentKey='skewer-campaign-1';
const boundaries=['legacyLength','oldFeedLength','manualTrayLength','oldGravityLength'];
const lengths=state=>boundaries.map(k=>state[k]||0);
function copyBoundaries(run,state){
  for(const key of boundaries){
    if(state[key])run[key]=state[key];
    else delete run[key];
  }
}
const noop=()=>{};
function makeGame(port,images){
  const c=port.ctx,clock=port.now||Date.now;
  const slots=storage(port.storage,R);
  const ui={mode:'home',modal:'',save:slots.read(),s:null,hint:-1,pressed:'',turn:null,canUndo:false,review:!!port.review,
    line:'',notice:slots.message(),saveFailed:slots.readOnly(),rating:0,page:0,freeSteps:0};
  const sfx=port.sounds||{play:noop,configure:noop,hide:noop,show:noop,destroy:noop};
  const art=createStall(c,R,images.stall,images.food,port.surface,port.reward.label);
  const display=createUI(c,art,R,images.home,images.stall);
  const save=ui.save;
  let view=port.view,buttons=[],pending=[],run=null,gesture=null,raf=null,timeout=0;
  let paused=false,disposed=false,lastFrame=0,lastHint=[],returnToGame='',sequence=0;
  const level=()=>R.levels[ui.s.level];
  const cur=()=>ui.s;
  const screen=()=>ui.mode==='play'&&!ui.modal;
  function sync(){
    if(ui.review)return;
    ui.saveFailed=!slots.write(save);
    if(ui.saveFailed)ui.notice=slots.message();
    else if(ui.notice===slots.message())ui.notice='';
    if(port.changed){
      port.changed({title:'撸串儿啦',level:save.current+1,cleared:save.stars.filter(Boolean).length,
        stars:save.stars.reduce((a,b)=>a+b,0),view:ui.modal||ui.mode},currentKey);
    }
  }
  function status(){
    const s=cur();let words='撸串儿啦，已完成 '+save.stars.filter(Boolean).length+' 关';
    if(ui.mode==='play'&&s)words+='，第 '+(s.level+1)+' 关，已穿 '+R.made(s)+'/'+level().total+' 串，'+
      s.open.map((v,i)=>v&&R.target(s,i)!=null?R.names[R.target(s,i)]+R.count(s,i)+'/3':'').filter(Boolean).join('、')+
      '，暂存 '+s.saucers.filter(i=>i!==null).length+' 块';
    if(s&&ui.modal==='orders'){
      const next=s.open.map((v,r)=>v&&s.recipe[r]?'第'+(r+1)+'签接'+(R.nextTicket(s,r)?.map(t=>R.names[t]).join('、')||'收签'):'').filter(Boolean);
      const dishes=level().plates.slice(s.next,s.next+3).map(d=>d.map(o=>R.names[o.type]).join('、'));
      words+='。备料单，'+next.join('，')+'。候补盘，'+(dishes.join('，')||'已上齐');
    }
    return words+'。'+(ui.notice||ui.line||'');
  }
  function paint(){
    if(disposed||paused)return;
    buttons=display.render(ui,clock(),view);
    if(!ui.turn&&port.status)port.status(status());
  }
  function schedule(){
    if(disposed||paused||raf!=null)return;
    if(!ui.turn&&!(ui.mode==='home'&&!save.prefs.calm))return;
    raf=port.request(frame);
  }
  function repaint(){paint();schedule()}
  function flash(t,delay=1700){
    ui.notice=t;
    clearTimeout(timeout);
    if(delay)timeout=setTimeout(()=>{ui.notice='';if(!ui.turn)repaint()},delay);
  }
  function frame(){
    raf=null;
    if(paused||disposed)return;
    if(ui.turn){
      const a=ui.turn;a.t=Math.max(0,clock()-a.start);
      if(a.t>=a.travel&&!a.reached){
        a.reached=true;
        const m=a.move;
        sfx.play(m.row<0?'dish':m.complete?'finish':m.pos===0?'thread':'thread2');
        if(m.complete)flash('串好啦！',820);
      }
      if(a.t>=a.duration){settle();return}
      paint();
    }else if(ui.mode==='home'&&clock()-lastFrame>55){lastFrame=clock();paint()}
    schedule();
  }
  function line(){
    const s=cur(),l=level();
    ui.canUndo=!!run&&run.moves.some(i=>i>=0);
    ui.freeSteps=0;
    if(s.status!=='playing'){ui.line=s.status==='won'?'全部穿好啦':'再试一次';return}
    // Only an old save at its migration boundary can need a free rewind.
    // Some coal-exhausted paths once relied on deferring a ready saucer.
    if(l.coal&&s.parked===l.coal&&run.manualTrayLength===run.moves.length&&!R.solve(s,1100).plan){
      ui.freeSteps=R.rollbackDistance(s,run.moves,1600,...lengths(run));
      if(ui.freeSteps){ui.line='旧局可免费撤回 '+ui.freeSteps+' 步，换盘继续';return}
    }
    const now=[0,1,2,3].map(i=>R.target(s,i)).filter(t=>t!==null);
    const targets=Array.from(new Set(now)).map(t=>R.names[t]);
    const visible=R.visible(s);
    const direct=visible.some(o=>R.lane(s,o.type)>=0&&!R.blocked(s,o.id));
    if(l.coal&&s.parked===l.coal){ui.line=direct?'炭已用完，只能直接穿签':'没有炭可暂存，点提示查看撤回路线';return}
    if(s.saucers.filter(o=>o==null).length===1){ui.line=direct?'仅剩一个空碟，先找签上要的食材':'只剩一碟，先撤回再换个顺序';return}
    if(R.waiting(s)){
      const need=visible.length+l.plates[s.next].length-Flow.maxVisible;
      if(need>0&&Flow.entrances(s.sites,Flow.rad(l,s.next)).length){
        ui.line='桌上已有 '+visible.length+' 块，再取 '+need+' 块可补盘';return;
      }
    }
    if(!direct){
      ui.line=l.num===1?'点「看单」找下串食材，暂存清盘':R.waiting(s)?'看下串要什么，再选一盘清空':'先腾出被挡住的食材';
      return;
    }
    if(l.num===0&&!run.moves.some(v=>v>=0)){ui.line='点左下盘的牛肉和玉米，试试穿串';return}
    if(l.num===0&&R.remaining(s,0).length===1&&R.lane(s,R.remaining(s,0)[0].type)>=0){
      ui.line='点完左下盘，木架就会补一盘';return;
    }
    if(s.recipe.some(q=>q&&new Set(q).size>1))ui.line='下一块  ·  '+targets.join('、');
    else ui.line='点'+targets.join('、')+'，三块穿成一串';
  }
  function saveTurn(){
    if(ui.s&&run&&cur().status!=='won')save.runs[cur().level]=run;
    sync();
  }
  function start(n,reset=false){
    if(!Number.isInteger(n)||n<0||n>=R.levels.length||(!ui.review&&n>available(save)))return;
    cancelTurn();
    const state=(!reset&&save.runs[n])||{moves:[],usedHint:false,undone:false};
    const old=R.replay(n,state.moves,...lengths(state));
    const resumeTray=state.pendingTray&&old.catchUp;
    ui.mode='play';ui.s=old.s;ui.modal='';ui.hint=-1;ui.rating=0;
    save.current=n;run={board:R.levels[n].board,moves:old.history,usedHint:!!state.usedHint,undone:!!state.undone};
    copyBoundaries(run,state);
    returnToGame='';const lesson=level().teach;
    if(cur().status==='lost')ui.modal='lost';
    else if(!run.moves.length&&lesson&&lesson!=='tap'&&!save.seen.includes(lesson))ui.modal='lesson';
    flash('',0);sfx.configure(save.prefs,true);
    if(resumeTray){
      ui.s=resumeTray.start;animate(resumeTray.steps,0,ui.review?680:90);return;
    }
    line();saveTurn();repaint();
  }
  function cancelTurn(){
    ui.turn=null;ui.pressed='';pending=[];gesture=null;lastHint=[];sequence++;
  }
  function open(mode){
    clearTimeout(timeout);ui.notice='';ui.hint=-1;ui.pressed='';ui.modal='';ui.mode=mode;
    ui.line='';ui.page=mode==='map'?Math.floor((ui.review?save.current:available(save))/6):0;
    if(mode==='home')returnToGame='';
    repaint();
  }
  function resume(){
    if(ui.modal==='lesson'&&level().teach&&!save.seen.includes(level().teach)){
      save.seen.push(level().teach);sync();
    }
    ui.mode='play';ui.modal='';ui.notice='';ui.hint=-1;returnToGame='';
    line();repaint();
  }
  function undo(){
    if(!ui.canUndo)return;
    const prev=R.rewind(run.moves,...lengths(run));
    run.moves=prev.moves;
    const free=ui.freeSteps>0;
    if(!free)run.undone=true;
    copyBoundaries(run,prev);
    const a=R.replay(cur().level,run.moves,...lengths(run));
    cancelTurn();ui.s=a.s;ui.modal='';ui.hint=-1;
    line();flash(free?'已撤回这步，不扣星':'已撤回上一步，签位保留',890);saveTurn();repaint();
  }
  function animate(steps,index=0,delay=0){
    const m=steps[index],calm=save.prefs.calm,auto=m.from>=0;
    const flow=art.transition(cur(),m);
    if(flow&&calm){flow.start=1;flow.span=1}
    const travel=calm?28:auto?226:m.row<0?228:308;
    const hold=calm?(m.complete?205:28):m.complete?689:auto?32:58;
    ui.turn={move:m,steps,index,flow,travel,calm,duration:Math.max(travel+hold,flow?flow.start+flow.span+8:0),
      start:clock()+(calm?0:delay),reached:false,t:0};
    flash('',0);ui.hint=-1;
    ui.line=m.row<0?R.names[m.type]+'放进小碟':
      (auto?'小碟自动补签':'第 '+(m.row+1)+' 根签')+'  ·  '+R.names[m.type]+' '+(m.pos+1)+'/3';
    if(paused)settle(true);else repaint();
  }
  function settle(silent=false){
    if(!ui.turn)return;
    const {steps,index}=ui.turn;
    // Backgrounding commits the whole chain in one go. An automatic flight
    // must never create a separate saved move or consume another undo.
    const m=silent?steps[steps.length-1]:steps[index];
    ui.turn=null;ui.hint=-1;ui.s=m.n;
    if(index===0&&steps[0].from<0)run.moves.push(steps[0].id);
    if(!silent&&index+1<steps.length){
      if(m.reveal)sfx.play('slide');
      animate(steps,index+1);return;
    }
    line();
    if(m.n.status==='won'){
      const n=cur().level;
      ui.rating=1+Number(!run.usedHint)+Number(!run.undone);
      save.stars[n]=Math.max(save.stars[n],ui.rating);delete save.runs[n];
      save.current=ui.review?n:n<29&&save.stars[n+1]===0?n+1:available(save);
      ui.modal='won';pending=[];ui.notice='';
      if(!silent)sfx.play(n===29?'champion':'win');
    }else if(m.n.status==='lost'){
      ui.modal='lost';pending=[];ui.notice='';if(!silent)sfx.play('fail');
    }else{
      if(ui.freeSteps)flash('',0);
      else if(steps.some(step=>step.lifted.length))flash('揭盖啦！新食材可以取了',1450);
      else if(m.thaw)flash('冰化啦，现在可以取了',1230);
      else if(m.spin)flash('金圈转到下一块了',880);
      else if(m.reveal)flash((m.arrivals.length>1?'补了 '+m.arrivals.length+' 盘':'新盘滑入')+
        '  ·  '+(R.waiting(m.n)?'还有 '+R.waiting(m.n)+' 盘':'全部上桌啦'),920);
      else if(m.row<0)flash(level().coal?'暂存一块 · 炭火剩 '+(level().coal-cur().parked):R.names[m.type]+'先放小碟，轮到时自动上签',1320);
      else if(m.from>=0&&!m.complete)flash(R.names[m.type]+'已自动上签',760);
      else if(!m.complete)flash('',0);
      if(!silent&&m.reveal)sfx.play('slide');
    }
    saveTurn();if(!silent){repaint();drain()}
  }
  function blockedText(id){
    const state=cur(),o=level().pieces[id],why=R.blocked(state,id);
    return {gone:'',lid:'再穿 '+R.lid(state,o.p)+' 串就能揭盖',wheel:'先取金圈里那一块',
      ice:'取完同盘其他食材就能解冻',wait:'轮到'+R.names[o.type]+'时会自动上签',shelf:'拿空一盘，候补盘就会滑入'}[why]||'';
  }
  function drain(){
    if(ui.turn||!screen()||!pending.length)return;
    while(pending.length){
      const id=pending.shift(),m=R.pick(cur(),id);
      if(!m){
        const note=blockedText(id);if(note)flash(note);
        continue;
      }
      if(lastHint[0]===id)lastHint.shift();else lastHint=[];
      animate(m.steps);return;
    }
    paint();
  }
  function pick(id){
    if(!screen()||pending.includes(id)||(ui.turn&&ui.turn.move.id===id))return;
    if(!ui.turn&&R.blocked(cur(),id)){
      flash(blockedText(id),1350);sfx.play('tap');paint();return;
    }
    pending.push(id);drain();
  }
  function hint(){
    const s=cur(),l=level();
    if(!lastHint.length)lastHint=R.solve(s,1100).plan||[];
    const id=lastHint[0];
    if(id===undefined){
      const distance=R.rollbackDistance(s,run.moves,1600,...lengths(run));
      flash(distance?'撤回 '+distance+' 步后有解，再点提示查看':'先撤回几步，换一盘试试',3200);paint();return;
    }
    const o=l.pieces[id],r=R.lane(s,o.type);
    ui.hint=id;run.usedHint=true;saveTurn();
    flash(r<0?'先把这块'+R.names[o.type]+'放小碟':'点圈里的'+R.names[o.type]+'，穿到第 '+(r+1)+' 根签',0);paint();
  }
  function unlock(row){
    if(cur().open[row])return;
    const batch=R.unlockTurn(cur(),row),next=batch?.start;
    if(!next||!next.recipe[row]){flash('剩下的签已经全在炉上啦');paint();return}
    const current=++sequence;ui.modal='reward';paint();
    Promise.resolve().then(()=>port.reward.play(row)).then(ok=>{
      if(disposed||sequence!==current)return;
      ui.modal='';
      if(!ok){flash('视频未看完，签位保持原样');repaint();return}
      ui.s=next;run.moves.push(-row-1);ui.hint=-1;lastHint=[];
      sfx.play('finish');
      if(batch.steps.length){animate(batch.steps);return}
      flash('第 '+(row+1)+' 根签已开启 · '+R.names[R.target(next,row)],1450);
      saveTurn();line();repaint();
    },()=>{
      if(disposed||sequence!==current)return;
      ui.modal='';flash('视频暂不可用，仍可用现有竹签通关');repaint();
    });
  }
  function act(id){
    if(disposed||paused)return;
    if(typeof id==='number'){pick(id);return}
    if(ui.turn)return;
    if(id==='shelf'&&cur().level===0){flash('先取空一盘，木架下的新盘就会滑入');paint();return}
    sfx.play('tap');
    if(id==='goHome')open('home');
    else if(id==='home'){
      if(returnToGame){ui.mode='play';ui.modal='pause';returnToGame='';ui.notice='';line();repaint()}
      else open('home');
    }else if(id==='start')start(save.current);
    else if(id==='advance')start(cur().level+1);
    else if(id==='map'){returnToGame='';open('map')}
    else if(id==='book'||id==='handbook'||id==='settings'){
      returnToGame=ui.mode==='play'?'pause':'';open(id==='settings'?'settings':'book');
    }else if(id==='prev'||id==='next'){
      const pages=ui.mode==='book'?3:5;
      ui.page=Math.min(pages-1,Math.max(0,ui.page+(id==='next'?1:-1)));ui.notice='';paint();
    }else if(id.indexOf('level:')===0){
      const n=Number(id.slice(6));if(ui.review||n<=available(save))start(n);
      else{flash('先过第 '+(available(save)+1)+' 关，就能继续');paint()}
    }else if(id==='orders'||id==='shelf'){ui.modal='orders';paint()}
    else if(id==='closeOrders'){ui.modal='';paint()}
    else if(id==='pause'){ui.modal='pause';paint()}
    else if(id==='resume')resume();
    else if(id==='undo')undo();
    else if(id==='hint')hint();
    else if(id==='retry'){if(ui.canUndo){ui.modal='confirm';paint()}else start(cur().level,true)}
    else if(id==='restart')start(cur().level,true);
    else if(id.indexOf('unlock:')===0)unlock(Number(id.slice(7)));
    else if(id==='sound'||id.indexOf('pref:')===0){
      const key=id==='sound'?'sound':id.slice(5);
      save.prefs[key]=!save.prefs[key];sfx.configure(save.prefs,true);if(save.prefs.sound)sfx.play('thread');
      if(id==='sound')flash(save.prefs.sound?'音效已开':'音效已关',900);
      sync();repaint();
    }
  }
  function hit(x,y){
    for(const b of buttons)if(x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)return b.id;
    if(!screen())return null;
    const s=cur(),a=ui.turn,l=level();
    if(y<Flow.lip)return null;
    const layout=a&&a.flow&&a.t>=a.flow.start?art.poses(a.flow,a.t):art.sites(s);
    let best=null,min=Infinity;
    for(const dish of layout){
      if(dish.y<dish.r+4)continue;
      if(R.lid(s,dish.p)>0&&Math.hypot(dish.x-x,dish.y-(y-Flow.lip)/Flow.ky)<dish.r)return l.plates[dish.p][0].id;
      const spin=a&&a.move.spin&&l.pieces[a.move.id].p===dish.p;
      if(spin)continue;
      for(const o of l.plates[dish.p]){
        if(s.where[o.id]!==0||(a&&a.move.id===o.id))continue;
        const pos=art.position(o,s,layout),d=Math.hypot(pos.x-x,pos.y-y);
        if(d<Math.max(75,pos.d*.54)&&d<min){best=o.id;min=d}
      }
    }
    if(best===null&&art.previews(s).some(b=>Math.hypot(b.x-x,b.y-(y-Flow.lip)/Flow.ky)<b.r))return 'shelf';
    return best;
  }
  function xy(x,y){const f=fit(view,ui.mode);return [(x-f.x)/f.sx,(y-f.y)/f.sy]}
  function down(x,y,id=0,solo=false){
    if(disposed||paused)return;
    // A window switch can swallow the release. A fresh single-finger press
    // cancels that stale gesture, while a second simultaneous finger cannot.
    if(gesture){
      if(gesture.id!==id&&!solo)return;
      cancel();
    }
    sfx.show();
    const [px,py]=xy(x,y);const action=hit(px,py);
    if(action===null)return;
    if(ui.turn&&typeof action==='string')return;
    gesture={id,x,y,action,mode:ui.mode,modal:ui.modal};
    if(typeof action==='string'){ui.pressed=action;paint()}
  }
  function up(x,y,id=0){
    if(!gesture||gesture.id!==id||disposed||paused)return;
    const g=gesture;gesture=null;ui.pressed='';
    if(g.mode===ui.mode&&g.modal===ui.modal&&Math.hypot(g.x-x,g.y-y)<20)act(g.action);
    else paint();
  }
  function cancel(){gesture=null;ui.pressed='';paint()}
  function hide(){
    paused=true;if(raf!==null)port.cancel(raf);raf=null;gesture=null;ui.pressed='';pending=[];
    if(ui.turn)settle(true);sfx.hide();
  }
  function show(){if(!disposed){paused=false;sfx.show();repaint()}}
  function resize(next){view=next;gesture=null;ui.pressed='';repaint()}
  function destroy(){
    if(disposed)return;hide();disposed=true;sequence++;clearTimeout(timeout);sfx.destroy();port.reward.destroy?.();
  }
  function hitList(){
    const items=buttons.slice();
    if(screen()&&!ui.turn){
      for(const o of R.visible(cur())){
        const id=o.id;
        if(R.blocked(cur(),id)==='lid'&&o.j!==0)continue;
        const pos=art.position(o,cur());if(!pos)continue;
        items.push({id,x:pos.x-65,y:pos.y-65,w:130,h:130,label:'第'+(o.p+1)+'盘'+R.names[o.type]});
      }
    }
    return items;
  }
  sfx.configure(save.prefs,false);
  if(ui.review){
    const first=port.review.stage;
    if(Number.isInteger(first)&&first>0&&first<=30){
      const {moves,focus,cue}=port.review;
      if(moves){
        save.runs[first-1]={moves,pendingTray:port.review.pendingTray};
        copyBoundaries(save.runs[first-1],port.review);
      }
      start(first-1);
      if(moves&&cue&&Number.isInteger(focus)&&!R.blocked(cur(),focus)){
        ui.hint=focus;flash(cue,0);paint();
      }
    }
    else open('map');
  }else repaint();
  return {down,up,cancel,hide,show,destroy,resize,hitList,status,
    snapshot:()=>({mode:ui.mode,modal:ui.modal,stage:ui.s,progress:save,active:!!ui.turn,highlight:ui.hint,
      note:ui.notice||ui.line,stars:ui.rating,view})};
}
module.exports={makeGame,R};
