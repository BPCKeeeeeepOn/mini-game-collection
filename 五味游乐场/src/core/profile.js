'use strict';
const {hash}=require('./util');
function blank(){
 return {v:1,stars:Array(30).fill(0),best:Array(30).fill(null),current:0,runs:{},
  music:true,sound:true,muted:false,calm:false,challenge:{score:0,count:0,stars:0,stamp:0},plays:0}
}
function progress(db,id){
 const prefix='wu.arcade.'+id+'.';let prior=-1,serial=0,notice='',protect=false;
 const candidates=[];
 for(let i=0;i<2;i++){
  try{
   const raw=db.get(prefix+i);if(!raw)continue;
   const {payload,seq,sum}=JSON.parse(raw);
   if(typeof payload!=='string'||hash(payload)!==sum||!Number.isSafeInteger(seq))throw Error('checkpoint');
   const o=JSON.parse(payload);
   if(o.v>1){protect=true;continue}
   if(o.v!==1||!Array.isArray(o.stars)||o.stars.length!==30||o.stars.some(v=>!Number.isInteger(v)||v<0||v>3))throw Error('stars');
   const p=blank();
   p.stars=o.stars;
   for(let j=1;j<30;j++)if(!p.stars[j-1])p.stars[j]=0;
   p.current=Number.isInteger(o.current)&&o.current>=0&&o.current<=frontier(p)?o.current:frontier(p);
   for(let k of ['sound','calm','music','muted'])if(typeof o[k]==='boolean')p[k]=o[k];
   if(Array.isArray(o.best)&&o.best.length===30)p.best=o.best.map(x=>Number.isFinite(x)&&x>=0?x:null);
   p.plays=Number.isInteger(o.plays)?o.plays:0;
   for(const k of Object.keys(p.challenge))if(o.challenge&&Number.isFinite(o.challenge[k])&&o.challenge[k]>=0)p.challenge[k]=o.challenge[k];
   if(o.runs&&typeof o.runs==='object')for(let k=0;k<=30;k++){
    const r=o.runs[k];if(r&&typeof r==='object'&&(k===30||k<=frontier(p)))p.runs[k]=r;
   }
   candidates.push({p,i,seq});
  }catch(_){notice='本机未能读取一份存档'}
 }
 candidates.sort((a,b)=>b.seq-a.seq);
 let p=blank();
 if(candidates.length){
  p=candidates[0].p;prior=candidates[0].i;serial=candidates[0].seq;if(notice)notice='已恢复备用存档';
 }
 if(protect)notice='存档版本较新，暂不覆盖';
 return {p,note:()=>notice,write(){
   if(protect)return false;
   try{
    const payload=JSON.stringify(p),key=prefix+(prior===0?1:0);
    const data=JSON.stringify({payload,seq:serial+1,sum:hash(payload)});
    db.set(key,data);
    if(db.get(key)!==data)throw Error('write');
    serial++;prior=prior===0?1:0;return true
   }catch(_){notice='本次进度只在页面内保留';return false}
 }}
}
function frontier(p){const v=p.stars.indexOf(0);return v<0?29:v}
const sum=p=>p.stars.reduce((a,b)=>a+b,0);
const cleared=p=>p.stars.filter(Boolean).length;
module.exports={blank,progress,frontier,sum,cleared}
