// Short original plucked motifs, tuned clacks, and a quiet eight-bar loop.
const fs=require('fs'),path=require('path'),{spawnSync}=require('child_process');
const dir=path.join(__dirname,'../assets/sound');
fs.mkdirSync(dir,{recursive:true});
let seed=673921;
function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
const hz=32000,pi=2*Math.PI,beat=.536;
const note=m=>440*2**((m-69)/12);
function track(name,seconds,score){
  const n=Math.round(seconds*hz),samples=new Float32Array(n);
  function add(at,len,fn){
    const base=Math.round(at*hz);
    for(let i=0;i<Math.round(len*hz);i++){
      const t=i/hz,f=Math.min(1,(len-t)*80);
      samples[(i+base)%n]+=fn(t)*f;
    }
  }
  function pluck(at,m,g=.16,len=.57,tone=1){
    const freq=note(m);
    add(at,len,t=>{
      const a=t*freq*pi,env=(1-Math.exp(-t*470))*Math.exp(-3.65*t/len);
      return g*env*(Math.sin(a)+tone*(.29*Math.sin(a*2.002)*Math.exp(-6*t)+.17*Math.sin(a*3.005)*Math.exp(-11*t)+.042*noise()*Math.exp(-119*t)));
    });
  }
  function knock(at,f,g=.16,len=.12){
    add(at,len,t=>g*(1-Math.exp(-t*1300))*(Math.sin(pi*t*f)*Math.exp(-6*t/len)+.35*Math.sin(pi*t*f*1.61)*Math.exp(-8*t/len)+.52*noise()*Math.exp(-190*t)));
  }
  function brush(at,g,len){
    let last=0;add(at,len,t=>{let n=noise(),v=n-last;last=n;return g*v*Math.sin(pi*t/len*.5)*Math.exp(-t*1.5/len)});
  }
  score({pluck,knock,brush});
  const buffer=Buffer.alloc(n*2);let max=0;
  samples.forEach((q,i)=>{const y=Math.max(-.85,Math.min(.85,q));max=Math.max(max,Math.abs(y));buffer.writeInt16LE(Math.round(y*32767),i*2)});
  const raw=path.join(dir,'.track-'+process.pid+'.pcm');
  fs.writeFileSync(raw,buffer);
  const run=spawnSync('ffmpeg',['-nostdin','-y','-loglevel','error','-f','s16le','-ar','32000','-ac','1','-i',raw,'-c:a','libmp3lame','-b:a',name==='night'?'64k':'72k',path.join(dir,name+'.mp3')],{timeout:8000});
  fs.unlinkSync(raw);
  if(run.error)throw run.error;
  if(run.status)throw Error(run.stderr.toString());
  console.log(name,Math.round(seconds*1000)+'ms',max.toFixed(3));
}
track('tap',.13,({knock})=>knock(0,670,.25));
track('thread',.26,({knock,pluck})=>{knock(0,369,.24);pluck(.008,72,.21,.23)});
track('thread2',.27,({knock,pluck})=>{knock(0,413,.25);pluck(.01,76,.215,.245)});
track('dish',.32,({knock,pluck})=>{knock(0,1020,.17);pluck(.005,86,.145,.29);pluck(.028,94,.054,.23)});
track('slide',.3,({brush,knock})=>{brush(0,.042,.2);knock(.177,387,.154,.099)});
track('finish',.65,({pluck,brush,knock})=>{knock(.001,395,.24);brush(.063,.039,.42);[79,84,88].forEach((n,i)=>pluck(i*.07,n,.23,.46))});
track('win',1.25,({pluck})=>[60,67,76,79,81,84].forEach((n,i)=>pluck(i*.114,n,.27,.66)));
track('champion',2.21,({pluck,knock})=>{[60,67,72,76,79,81,79,84,88,91].forEach((n,i)=>pluck(i*.126,n,.21,.74));[0,.51,1.01].forEach(t=>knock(t,210,.33))});
track('fail',.94,({pluck})=>[71,67,64,60].forEach((n,i)=>pluck(i*.116,n,.21,.51)));
track('night',beat*32,({pluck,knock,brush})=>{
  const harmony=[[48,55,64],[45,52,60],[41,48,57],[43,50,59],[48,55,64],[41,48,57],[43,50,59],[48,55,64]];
  const song=[[72,76,79,81,79],[76,72,69,72],[69,72,76,79,76],[74,71,67],[72,74,76,79,84],[81,79,76,72],[74,79,74,71,69],[67,72,76,72]];
  for(let bar=0;bar<8;bar++){
    const begin=bar*4*beat,h=harmony[bar];
    [0,2].forEach((j,i)=>{pluck(begin+j*beat,h[i],.18,.94,.62);knock(begin+j*beat,125,.08,.23)});
    [1,3].forEach(j=>{pluck(begin+(j+.02)*beat,h[2],.095,.37);brush(begin+(j+.51)*beat,.015,.15)});
    song[bar].forEach((n,j)=>{
      const st=begin+[0,.55,1.48,2.03,3.04][j]*beat;
      pluck(st,n,.15+(j===0?.02:0),.68);
      pluck(st+.161,n,.028,.83);
    });
  }
});
