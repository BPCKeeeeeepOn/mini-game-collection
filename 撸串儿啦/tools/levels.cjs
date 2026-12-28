'use strict';
// Authoring and selection run only on the developer's computer. The packaged
// game reads the selected, fixed boards. Never reroll a plate during a game.
const fs=require('node:fs'),path=require('node:path');
const {createRules}=require('../src/rules');
const servings=require('./servings.cjs');
// Seats used by 1.5 and 1.6. Existing saved moves use these exact positions.
const positions={5:[1,0,2,3,4,5],6:[0,2,4,3,1,5],18:[0,2,1,3,4,5],24:[1,4,0,3,2,5]};
// Wide two-piece dishes occupy the same space on screen and in physics.
// Values add to the radius in counter coordinates, indexed by plate number.
// The actual pieces, ticket queues, and reserve order stay unchanged.
const seats={5:[1,0,2,4,3,5],8:[0,1,2,3,5,4],28:[0,1,2,3,5,4],30:[0,1,2,5,4,3]};
const rims={
  1:{1:16,5:16},2:{2:20,5:20,6:20},3:{2:16,5:16,7:16,8:16},4:{2:20,5:20,8:20},
  5:{0:10,2:10,5:10,6:20,7:20,8:20,9:20,10:20},
  6:{0:18,2:26,5:2,6:14,7:10,8:8},
  7:{0:16},8:{2:16,5:10,6:12,7:16,9:18,10:16,11:16},
  9:{6:20,8:20,9:20,11:20},10:{0:10,2:10,5:10,6:15,7:15,8:15,9:15,10:15,11:15,12:15,13:15},
  11:{6:16},12:{6:20},14:{6:20,7:20},15:{4:16,6:16,9:16,11:16,13:16},
  16:{8:16,10:16,12:16,14:16},17:{5:20,6:10,7:18,8:16},
  18:{0:10,2:10,4:10,5:10,6:20,7:20,8:20,9:20,10:20,11:20,12:20,13:20,14:20,15:20,16:20,17:20},
  19:{8:16,10:16,12:16,14:16},20:{6:16,9:16,11:16,13:16,15:16},
  21:{2:18,4:20,5:18,6:16,7:16,9:12},22:{6:16,7:16},
  24:{6:18,7:18,8:18,9:18,10:18,11:18,12:18,13:18,14:18,15:18,16:18,17:18,18:18},
  27:{2:16,4:18,5:20,6:18,7:18,9:10},28:{2:18,5:20,7:12},
  29:{6:16,9:16,11:16,13:16,15:16,17:16,19:16},30:{4:20,5:12,6:20,7:10,8:10,9:16}
};
// Keep the pre-regrouping deal reproducible for saved runs. It defines the
// tickets, plate sizes and special slots. Actual portions are authored below.
const intro=[
  {label:'第一炉',layout:0,rods:[['000','555','333'],['111','222']],dishes:['01','05','12','53','023','51','32'],teach:'tap'},
  {label:'先腾一盘',layout:1,rods:[['111','555','333','777'],['000','222','444']],dishes:['17','345','04','2573','47','23','15','01','02']}
];
// Key constraints for each board. Seeds below are chosen offline, and replayed
// unchanged on rebuild. The final serving can contain several of one food.
// title, skewers, kinds, lids, pairs, trios, ice, wheels, coal, seed, lesson.
const plan=[
 ['留个空碟',8,8,[],0,0,0,0,0,650],
 ['揭开第一盖',8,8,[1],0,0,0,0,0,1940,'lid'],
 ['藏在下一盘',9,9,[2],0,0,0,0,0,9675],
 ['开张小考',10,9,[1,4],0,0,0,0,0,4745],
 ['穿个双拼',9,8,[1],2,0,0,0,0,9660,'pair'],
 ['先穿哪一串',10,9,[1,3],3,0,0,0,0,60275],
 ['炭火正好',10,9,[2,4],4,0,0,0,0,34335],
 ['两炉齐开',11,9,[2,5],5,0,0,0,0,86650],
 ['冰镇鱿鱼',10,9,[2],2,0,2,0,0,597,'ice'],
 ['双味招牌',11,9,[2,4],4,0,2,0,0,133],
 ['凉盘先上',11,9,[1,4],3,0,3,0,0,1312],
 ['化冰有招',12,9,[2,5],4,0,3,0,0,51],
 ['转一转',11,9,[1],3,0,1,2,0,292,'wheel'],
 ['金圈取料',12,9,[2,5],4,0,2,2,0,1436],
 ['先荤后素',12,9,[1,4],4,0,3,2,0,1051],
 ['转盘大会',13,9,[2,5],5,0,2,3,0,480],
 ['三色初尝',12,9,[1,4],2,3,2,1,0,1055,'trio'],
 ['夜风拌香',13,9,[2,5],3,3,2,2,0,564],
 ['三色回旋',13,9,[1,4],3,4,2,3,0,1191],
 ['火候刚好',14,9,[2,5],4,4,3,3,0,1288],
 ['精打细算',13,9,[2,5],3,3,2,2,9,621,'coal'],
 ['还剩几块炭',14,9,[1,5],3,4,3,2,9,215],
 ['灯火满街',14,9,[2,5],4,4,3,3,9,1184],
 ['冰火三重奏',15,9,[2,5],4,5,3,3,10,1560],
 ['最后一桌',15,9,[2,6],4,6,2,4,10,2970],
 ['压轴好戏',16,9,[2,4,8],5,5,3,3,10,11358],
 ['全街包场',16,9,[2,5,9],5,6,3,4,11,5507],
 ['夜市串王',17,9,[2,6,10],5,7,4,4,11,453]
];
function rng(seed){let x=seed>>>0;return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)}
function propose(p,k,attempt){
  const [label,num,nkind,gates,doubles,triples,iceN,spins,coal,,teach]=p;
  const rand=rng(2352027+k*192731+attempt*4127);
  function shuffle(arr){let t=arr.slice();for(let i=t.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[t[i],t[j]]=[t[j],t[i]]}return t}
  const range=n=>Array.from({length:n},(_,i)=>i);
  const pool=shuffle(range(9)).slice(0,nkind);
  const left=pool.slice(0,Math.ceil(nkind/2)),right=pool.slice(left.length);
  const sizesByLayout=num%2===0?[[2,3,2,2,5,2],[2,3,2,4,5,2],[2,3,2,4,3,2]]:[[2,3,2,4,2,2],[2,3,2,3,2,3],[2,3,2,3,5,2]];
  const ix=(attempt+k)%3;
  const layout=num%2===0?[0,2,1][ix]:[1,0,2][ix];
  const sizes=sizesByLayout[ix].slice();
  for(let sum=sizes.reduce((a,b)=>a+b,0);sum<num*3;sum+=2)sizes.push(2);
  const groups=[left,right],lanes=[[],[]];
  const demand=Array(9).fill(0);
  const many=shuffle(range(num));
  if(teach==='pair'||teach==='trio'){const z=many.indexOf(0);[many[z],many[0]]=[many[0],many[z]]}
  for(let j=0;j<num;j++){
    let w=j%2;
    const choices=groups[w],slot=lanes[w].length;
    const n=many.indexOf(j)<triples?3:many.indexOf(j)<triples+doubles?2:1;
    let ranked=shuffle(choices).sort((a,b)=>demand[a]-demand[b]);
    if(slot<choices.length){
      const i=ranked.indexOf(choices[slot]);
      if(i>=0)ranked.unshift(ranked.splice(i,1)[0]);
    }
    const [a,b,c]=ranked;
    const ticket=n===3?[a,b,c]:n===2?(rand()>.5?[a,b,a]:[a,a,b]):[a,a,a];
    for(let v of ticket)demand[v]++;
    lanes[w].push(ticket);
  }
  const future=lanes[0].flatMap((q,i)=>q.concat(lanes[1][i]||[]));
  const plates=[];let pending=future.slice();
  for(const [pi,size] of sizes.entries()){
    let part=[];
    for(let j=0;j<size;j++){
      const all=pending.map((id,i)=>({id,i}));
      const varied=all.filter(v=>!part.includes(v.id));
      const avail=varied.length?varied:all;
      if(!avail.length)return null;
      let best=Infinity,choice=null;
      for(const v of avail){
        const leftCount=pending.filter(i=>i===v.id).length;
        let score=v.i*(attempt%5===0?0:.24+.13*(attempt%5))+rand()*(22+k*.9);
        if(pi===0&&j===0&&attempt%4!==1)score=v.i;
        if(leftCount>=sizes.length-pi)score-=999;
        if(score<best){best=score;choice=v}
      }
      part.push(choice.id);pending.splice(choice.i,1);
    }
    plates.push(shuffle(part).join(''));
  }
  if(pending.length)return null;
  const possible=shuffle([1,2,3,4,5]);
  let covers={},ice={},wheels=[];
  for(let i=0;i<gates.length;i++){
    let pick=i===0?possible.pop():i===1?(rand()<.44?possible.pop():6):Math.min(plates.length-1,9);
    covers[pick]=gates[i];
  }
  const trays=shuffle(range(sizes.length).filter(v=>covers[v]===undefined));
  const chooseDish=(opening=false)=>{
    const i=trays.findIndex(q=>!opening||q<6);
    return i>=0?trays.splice(i,1)[0]:trays.pop();
  };
  for(let i=0;i<spins;i++)wheels.push(chooseDish(i===0));
  for(let i=0;i<iceN;i++){
    const id=chooseDish(i===0);
    ice[id]=Math.floor(rand()*plates[id].length);
  }
  return {label,layout,rods:lanes.map(l=>l.map(v=>v.join(''))),dishes:plates,covers,ice,wheels,coal,teach:teach||''};
}
function arrange(){
  const drafts=intro.concat(plan.map((p,i)=>propose(p,i+3,p[9])));
  if(drafts.some(b=>!b)||drafts.length!==30||servings.length!==30)throw Error('Bad campaign');
  const before=createRules(drafts);
  return drafts.map((draft,i)=>{
    const dishes=servings[i].split(' '),old=before.levels[i];
    if(dishes.length!==old.plates.length||dishes.some((d,p)=>d.length!==old.plates[p].length))
      throw Error('Plate size or queue length changed on '+old.id);
    // Each saved tap still addresses an individual piece. Carry over only
    // compatible moves from the previous board, including the old tutorial.
    const changed=old.pieces.filter(o=>o.type!==Number(dishes[o.p][o.j])).map(o=>o.id);
    return {...draft,dishes,spots:positions[old.id],seats:seats[old.id],rims:rims[old.id],previous:{board:old.board,changed}};
  });
}
function build(){
  const all=arrange();
  const r=createRules(all);
  for(const L of r.levels){
    for(const open of [[],[-3],[-4],[-3,-4],[-4,-3]]){
      const s=r.replay(L.num,open).s;
      if(!r.solve(s,1100).plan)throw Error('No solution on '+L.id+' / '+open);
    }
  }
  const out='// Generated by tools/levels.cjs. Fixed, tested campaign.\nmodule.exports=[\n'+all.map(b=>'  '+JSON.stringify(b)).join(',\n')+'\n];\n';
  fs.writeFileSync(path.join(__dirname,'../src/levels.js'),out);
}
if(require.main===module)build();
module.exports={propose,plan,intro,arrange};
