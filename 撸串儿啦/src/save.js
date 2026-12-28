'use strict';
const version=6, prefix='luchuan.campaign.';
function blank(){return {version,stars:Array(30).fill(0),current:0,runs:{},seen:[],prefs:{sound:true,music:false,calm:false}}}
function stamp(json){
  let n=0x811c9dc5;
  for(let i=0;i<json.length;i++)n=Math.imul(n^json.charCodeAt(i),16777619);
  return n>>>0;
}
function storage(io,rules){
  let revision=0,last=-1,locked='',notice='';
  function read(){
    const slots=[];
    for(let key=0;key<2;key++)try{
      let raw;
      // An unreadable slot may hold the newest save. Never overwrite it.
      try{raw=io.get(prefix+key)}catch(_){locked='存档读取失败，本次只读';continue}
      if(!raw)continue;
      const record=JSON.parse(raw);
      if(!Number.isSafeInteger(record.revision)||record.revision<0||typeof record.json!=='string'||stamp(record.json)!==record.hash)throw Error('bad save');
      const value=JSON.parse(record.json);
      if(value.version>version){locked='存档版本较新，本次只读';continue}
      if(![1,2,3,4,5,version].includes(value.version)||!Array.isArray(value.stars)||value.stars.length!==30||!value.stars.every(v=>Number.isInteger(v)&&v>=0&&v<=3))throw Error('bad rating');
      const state=blank();
      let updated=false;
      state.stars=value.stars.slice();
      for(let n=1;n<state.stars.length;n++)if(!state.stars[n-1])state.stars[n]=0;
      const frontier=available(state);
      state.current=Number.isInteger(value.current)&&value.current>=0&&value.current<=frontier?value.current:frontier;
      state.seen=Array.isArray(value.seen)?value.seen.filter(v=>typeof v==='string').slice(0,16):[];
      for(const p of Object.keys(state.prefs))if(value.prefs&&typeof value.prefs[p]==='boolean')state.prefs[p]=value.prefs[p];
      for(let i=0;i<=frontier;i++){
        const run=value.runs&&value.runs[i];
        if(!run||!Array.isArray(run.moves)||run.moves.length>180||run.moves.some(x=>!Number.isInteger(x)))continue;
        // Regrouping keeps plate sizes and recipe queues. A legacy run can
        // continue if none of its taps changed type and a finish is possible.
        const {board,previous}=rules.levels[i];
        const prefixLength=(at,stored)=>value.version<at?run.moves.length:
          Number.isInteger(stored)?Math.max(0,Math.min(stored,run.moves.length)):0;
        const legacyLength=prefixLength(3,run.legacyLength);
        const oldFeedLength=prefixLength(4,run.oldFeedLength);
        const manualTrayLength=prefixLength(5,run.manualTrayLength);
        const oldGravityLength=prefixLength(6,run.oldGravityLength);
        let same=run.board===board;
        const prior=previous&&(value.version===1?i===0:run.board===previous.board);
        if(!same&&prior&&!run.moves.some(id=>previous.changed.includes(id))){
          const attempt=rules.replay(i,run.moves,legacyLength,oldFeedLength,manualTrayLength,oldGravityLength);
          same=attempt.history.length===run.moves.length&&!!rules.solve(attempt.s,1100).plan;
        }
        const moves=same?run.moves:run.moves.filter(id=>id===-3||id===-4);
        if(!same){
          if(i===state.current)updated=true;
          if(!moves.length)continue;
        }
        const replay=same?rules.replay(i,moves,legacyLength,oldFeedLength,manualTrayLength,oldGravityLength):rules.replay(i,moves);
        if(replay.history.length===moves.length&&(replay.s.status!=='won'||replay.catchUp)){
          state.runs[i]={board,moves:replay.history,usedHint:same&&!!run.usedHint,undone:same&&!!run.undone};
          if(same&&legacyLength)state.runs[i].legacyLength=legacyLength;
          if(same&&oldFeedLength)state.runs[i].oldFeedLength=oldFeedLength;
          if(same&&manualTrayLength)state.runs[i].manualTrayLength=manualTrayLength;
          if(same&&oldGravityLength)state.runs[i].oldGravityLength=oldGravityLength;
          if(replay.catchUp&&(value.version<5||run.pendingTray||replay.s.status==='won'))state.runs[i].pendingTray=true;
        }
      }
      slots.push({key,revision:record.revision,value:state,updated});
    }catch(e){notice='已跳过损坏的存档'}
    if(locked)notice=locked;
    slots.sort((a,b)=>b.revision-a.revision);
    if(!slots.length)return blank();
    last=slots[0].key;revision=slots[0].revision;
    if(notice&&!locked)notice='已恢复上一份存档';
    if(!notice&&slots[0].updated)notice='本关已重新摆盘，星级和解锁进度已保留';
    return slots[0].value;
  }
  function write(value){
    if(locked)return false;
    try{
      const json=JSON.stringify(value),k=last===0?1:0;
      const raw=JSON.stringify({revision:revision+1,hash:stamp(json),json});
      io.set(prefix+k,raw);
      if(io.get(prefix+k)!==raw)throw Error('storage write incomplete');
      revision++;last=k;return true;
    }catch(e){notice='设备存储不可用，进度仅本次有效';return false}
  }
  return {read,write,readOnly:()=>!!locked,message:()=>notice};
}
function available(s){const i=s.stars.indexOf(0);return i<0?29:i}
module.exports={blank,storage,available,stamp};
