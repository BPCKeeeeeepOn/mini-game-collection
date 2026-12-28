'use strict';
// Five original short looping scores. Timbres are built from oscillators,
// shaped noise, envelopes and delayed voices, then encoded to mono MP3.
const fs=require('fs'),{spawnSync}=require('child_process'),{rng}=require('../src/core/util');
const songs={
 cat:{bpm:96,key:60,bars:[0,5,4,2,0,3,4,0],timbre:'pluck',notes:[
 [2,4,5,-1,4,2,1,-1],[0,-1,2,4,5,7,-1,-1],[6,4,1,2,-1,1,-1,0],[2,-1,3,4,2,-1,-1,-1],
 [2,4,5,7,9,-1,7,5],[5,-1,4,3,2,0,-1,2],[1,4,-1,6,5,4,1,-1],[2,-1,0,-1,-1,-1,-1,-1]]},
 sea:{bpm:112,key:57,bars:[5,3,0,4,5,1,3,4],timbre:'wet',notes:[
 [2,-1,5,6,7,-1,6,5],[3,2,-1,0,3,5,-1,4],[2,-1,7,-1,4,2,-1,0],[1,-1,4,5,4,-1,-1,-1],
 [2,3,5,-1,7,9,7,-1],[8,-1,6,5,3,1,3,-1],[3,5,7,5,-1,3,-1,2],[1,4,-1,1,-1,-1,1,-1]]},
 jelly:{bpm:121,key:62,bars:[0,2,3,4,5,2,1,4],timbre:'sugar',notes:[
 [4,4,-1,2,5,-1,4,2],[2,-1,6,6,4,-1,2,-1],[3,5,-1,7,5,3,2,-1],[1,4,6,4,-1,1,-1,-1],
 [5,5,9,-1,7,5,-1,2],[6,4,2,-1,4,-1,-1,-1],[3,1,-1,3,5,4,3,-1],[4,1,4,6,7,-1,-1,-1]]},
 lamp:{bpm:80,key:57,bars:[5,0,3,4,5,0,1,5],timbre:'silk',notes:[
 [5,-1,-1,7,9,-1,-1,-1],[7,5,4,-1,2,-1,-1,-1],[0,-1,2,4,5,7,5,-1],[4,-1,-1,-1,-1,2,4,-1],
 [5,7,-1,9,11,-1,-1,9],[7,-1,5,4,2,-1,-1,-1],[1,-1,2,4,2,-1,1,0],[5,-1,-1,-1,-1,-1,-1,-1]]},
 sky:{bpm:117,key:65,bars:[0,3,5,4,0,2,3,4],timbre:'flute',notes:[
 [0,2,4,-1,7,6,4,-1],[5,-1,7,5,-1,3,2,-1],[2,5,-1,7,9,-1,7,5],[4,-1,1,4,6,-1,-1,-1],
 [4,7,9,-1,7,-1,4,2],[6,4,-1,-1,2,-1,1,2],[3,5,7,5,3,-1,0,1],[4,-1,6,8,7,-1,-1,-1]]}
};
const rate=24000,tau=Math.PI*2,freq=n=>440*2**((n-69)/12);
function sound(id,spec){
 const dir='assets/'+id+'/sound';fs.mkdirSync(dir,{recursive:true});
 const rnd=rng(spec.key*spec.bpm),dur=60/spec.bpm;
 const hz=d=>freq(spec.key+Math.floor(d/7)*12+[0,2,4,5,7,9,11][(d+70)%7]);
 let v,loop;
 function init(seconds,repeat=false){v=new Float32Array(Math.ceil(rate*seconds));loop=repeat}
 function note(at,f,time,level,kind='pluck',to=0){
  const start=Math.floor(at*rate),count=Math.floor(rate*time);
  let phase=0,z=0;
  for(let i=0;i<count;i++){
   const t=i/rate,p=i/count,k=(start+i)%v.length;
   if(!loop&&start+i>=v.length)break;
   const key=to?f+(to-f)*p:f;
   phase+=tau*key/rate;
   let s=Math.sin(phase),env=Math.min(1,t/.009)*Math.exp(-4.6*p)*Math.min(1,(1-p)*13);
   z=.72*z+.28*(rnd()*2-1);
   if(kind==='pluck')s+=.36*Math.sin(phase*2.004)+.14*Math.sin(phase*3.001)*Math.exp(-6*p)+.06*z;
   if(kind==='sugar')s=Math.sin(phase+.52*Math.sin(phase*2)*Math.exp(-5*p))+.12*Math.sin(phase*3.02);
   if(kind==='wet')s=Math.sin(phase+.26*Math.sin(phase*2.09+Math.sin(t*25)))+.18*Math.sin(phase*3);
   if(kind==='silk')s=Math.sin(phase+.045*Math.sin(t*34))+.3*Math.sin(phase*2.007)+.18*Math.sin(phase*3.009)*Math.exp(-6*p)+.1*z;
   if(kind==='bell')s+=.3*Math.sin(phase*2.017)+.13*Math.sin(phase*4.27);
   if(kind==='flute'){s=Math.sin(phase+.085*Math.sin(t*35))+.18*Math.sin(phase*2)+.06*z;env=Math.sin(Math.PI*Math.sqrt(p))**1.32}
   if(kind==='pad'){s=.55*Math.sin(phase*.994)+.45*Math.sin(phase*1.002)+.14*Math.sin(phase*2);env=Math.sin(p*Math.PI)**1.5}
   if(kind==='brush')s=z;
   v[k]+=s*level*env
  }
 }
 function save(name,peak=.53){
  let max=0;for(let n of v)max=Math.max(max,Math.abs(n));
  const buf=Buffer.alloc(v.length*2);for(let i=0;i<v.length;i++)buf.writeInt16LE(Math.round(peak*32767*v[i]/max),i*2);
  const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0','-codec:a','libmp3lame','-b:a',loop?'56k':'56k','-map_metadata','-1','-y',dir+'/'+name+'.mp3'],{input:buf});
  if(result.status!==0)throw Error(String(result.stderr));
 }
 init(32*dur,true);
 spec.bars.forEach((ch,i)=>{
  const start=i*4*dur;
  for(let j=0;j<3;j++)note(start+.04*j,hz(ch+j*2-7),4.45*dur,.16,'pad');
  for(let j of [0,2]){
   note(start+j*dur,hz(ch-14+(j?4:0)),dur*1.95,.36,'sine');
   if(id!=='lamp')note(start+j*dur,108,.126,.21,'sine',55)
  }
  for(let j=0;j<8;j++){
   const pos=start+j*.5*dur+(j%2&&id==='cat'?.061:0);
   if(j%2===1)note(pos,hz(ch-7+[2,4,7,4][(j-1)/2]),dur*1.34,.158,'pluck');
   if(j%2&&id!=='lamp')note(pos,231,.086,.09,'brush');
   const tone=spec.notes[i][j];if(tone<0)continue;
   const len=(id==='flute'||id==='sky'?.9:1.55)*(spec.notes[i][j+1]===-1?1.7:1)*dur;
   note(pos,hz(tone),len,.29,spec.timbre);
   note(pos+.762*dur,hz(tone),len*.95,.042,spec.timbre);
  }
 });
 save('theme',.47);
 function seq(name,tones,spacing,life,kind='bell'){
  init(life+(tones.length-1)*spacing+.018);
  tones.forEach((n,j)=>note(.002+j*spacing,hz(n),life,.5,kind));save(name)
 }
 seq('win',[0,2,4,7,9,11,14],.097,.71,spec.timbre);
 seq('lose',[4,3,1,-2],.112,.5,'pluck');
 seq('start',[0,2,7],.061,.28,spec.timbre);
 seq('good',[7,9,11],.069,.41);
 seq('tap',[5],0,.12,'pluck');
 seq('touch',[1],0,.145,'sugar');
 seq('ping',[4,9],.055,.27,'bell');
 seq('chain',[7,9,11,14],.055,.42,spec.timbre);
 init(.24);note(0,hz(0),.14,.52,'wet',hz(8));note(.075,hz(9),.15,.32,'sine');save('pop');
 init(.16);note(0,174,.142,.57,'sine',62);note(0,450,.09,.3,'brush');save('bump');
 init(.125);note(0,hz(5),.084,.63,'wet',hz(2));note(.002,540,.095,.32,'brush');save('impact',.42);
 init(.29);note(.012,hz(1),.18,.42,spec.timbre,hz(4));note(0,280,.22,.23,'brush');note(.09,hz(5),.195,.21,'pluck');save('slide',.45);
 init(.49);note(.008,165,.47,.6,'brush');note(0,hz(0),.43,.14,'flute',hz(10));save('swoosh',.33);
}
for(const id of Object.keys(songs))sound(id,songs[id]);
