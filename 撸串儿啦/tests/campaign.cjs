'use strict';
const {artwork,env,memory}=require('./fixture.cjs');
const {R}=require('../src/controller');
const {fit}=require('../src/interface');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const folder=path.join(__dirname,'../docs/screens');
fs.mkdirSync(folder,{recursive:true});
function choose(e,id){
  const b=e.session.hitList().find(t=>t.id===id);
  assert(b,'Missing hotspot '+id);
  const f=fit(e.view,e.session.snapshot().mode);
  return [f.x+(b.x+b.w/2)*f.sx,f.y+(b.y+b.h/2)*f.sy];
}
async function campaign(){
  const images=await artwork(),io=memory();
  let e=env(images,{io}),totals={taps:0,dishes:0,progress:[],resume:0};
  const startTime=Date.now();
  e.tap('map');e.tap('level:5');assert.equal(e.session.snapshot().mode,'map');
  e.tap('home');e.tap('start');
  for(let i=0;i<30;i++){
    const L=R.levels[i];
    if(e.session.snapshot().modal==='lesson')e.tap('resume');
    assert.equal(e.session.snapshot().stage.level,i);
    assert.equal(e.session.snapshot().mode,'play');
    // Use a complete path here to verify input and rendering. The independent
    // difficulty test also plays the former greedy strategy and expects misses.
    const route=R.solve(e.session.snapshot().stage,1100).plan;
    assert(route,'no hint path on '+L.id);
    let count=0,hold=0,automatic=0,taps=[];
    if(i>0){
      const old=JSON.stringify(e.session.snapshot().stage);
      e.tap('orders');assert.equal(e.session.snapshot().modal,'orders');
      assert(e.session.status().includes('备料单'));
      if(i===7)e.shoot(path.join(folder,'orders.png'));
      e.tap('closeOrders');assert.equal(JSON.stringify(e.session.snapshot().stage),old);
    }
    while(e.session.snapshot().modal===''&&count<160){
      const snap=e.session.snapshot(),s=snap.stage;
      assert.equal(s.status,'playing');
      assert(R.visible(s).length<=18);
      assert.equal(s.table.length,s.sites.length);
      const id=route[count];
      assert(Number.isInteger(id),'missing move at '+i);
      const m=R.pick(s,id);
      assert.equal(s.where[id],0,'expected a large-plate tap');
      automatic+=m.steps.length-1;
      const [x,y]=choose(e,id);
      e.tap(id,false);
      assert(e.session.snapshot().active,'tap not accepted: L'+L.id+', id='+id+', x='+x+' y='+y+' '+e.session.status());
      if(m.emptied)totals.dishes++;
      if(m.row<0)hold++;
      const fx=m.spin?'wheel':m.lifted.length?'lid':m.thaw?'ice':m.complete&&new Set(s.recipe[m.row]).size===3?'mixed':'';
      if(fx&&!totals[fx]){
        e.frame(fx==='lid'?428:fx==='mixed'?340:169);e.shoot(path.join(folder,fx+'-motion.png'));totals[fx]=L.id;
      }
      if(count===3&&[0,1,6,7,10,14,18,22,29].includes(i)){
        e.frame(111);e.session.hide();e.session.destroy();
        e=env(images,{io});e.tap('start');totals.resume++;
      }else e.settle();
      if(e.session.snapshot().modal==='won')assert.equal(m.n.status,'won');
      else assert.deepEqual(e.session.snapshot().stage,m.n,'target routing mismatch on L'+L.id+' move '+count+' food '+id);
      count++;taps.push(id);
    }
    const result=e.session.snapshot();
    assert.equal(result.modal,'won','L'+L.id);
    assert.equal(result.stars,3);assert.equal(result.progress.stars[i],3);
    assert.equal(result.stage.where.filter(v=>v===2).length,L.pieces.length);
    assert.equal(result.stage.table.length,0);assert.equal(R.made(result.stage),L.total);
    assert.equal(count,L.pieces.length);assert.equal(automatic,hold);
    totals.taps+=count;totals.progress.push({level:L.id,taps:count,temporary:hold,automatic,stars:result.stars});
    if(i===0||i===29)e.shoot(path.join(folder,'won-'+L.id+'.png'));
    if(i<29)e.tap('advance');
    if(i%6===5)console.log('campaign: finished',L.id,'in',Math.round((Date.now()-startTime)/1000),'s');
  }
  e.tap('map');assert(e.session.snapshot().progress.stars.every(v=>v===3));
  e.shoot(path.join(folder,'map-cleared.png'));e.tap('home');e.shoot(path.join(folder,'home-cleared.png'));
  e.session.destroy();
  e=env(images,{io});
  assert.equal(e.session.snapshot().progress.stars.reduce((a,b)=>a+b,0),90);
  e.tap('map');e.tap('level:25');assert.equal(e.session.snapshot().stage.level,25);
  e.session.destroy();return totals;
}
module.exports=campaign;
if(require.main===module)campaign().then(v=>{
  fs.writeFileSync(path.join(folder,'../campaign.json'),JSON.stringify(v,null,2));console.log('Campaign OK',v.taps,'taps');
}).catch(err=>{console.error(err);process.exitCode=1});
