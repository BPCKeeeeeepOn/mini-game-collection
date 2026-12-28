'use strict';
const fs=require('fs'),path=require('path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const ids=['cat','jelly','lamp','sea','sky'];
const atlases={
 cat:['cat-pets',2,[0,315,630,940,1254],[[0,630,1254]],848],
 jelly:['jelly-fruit',3,[0,316,614,927,1254],[[0,431,810,1254]],784],
 lamp:['lamp-decor',3,[0,418,823,1254],[[0,405,833,1254],[0,425,843,1254],[0,413,819,1254]],770],
 sea:['sea-friends',3,[0,404,808,1254],[[0,417,833,1254],[0,420,812,1254],[0,396,832,1254]],749],
 sky:['sky-post',3,[0,390,802,1254],[[0,415,838,1254]],764]
};
async function build(id){
 const out='assets/'+id+'/';fs.mkdirSync(out,{recursive:true});fs.mkdirSync('site',{recursive:true});
 const m=await loadImage('art/'+id+'.png'),half=Math.floor(m.width/2);
 for(let i=0;i<2;i++){
  const src=createCanvas(half-4,m.height),g=src.getContext('2d');
  g.drawImage(m,half*i+2,0,half-4,m.height,0,0,half-4,m.height);
  fs.writeFileSync(out+(i?'stage':'home')+'.jpg',src.toBuffer('image/jpeg',i?87:91));
 }
 const [name,num,rows,cols,size]=atlases[id];
 const atlas=await loadImage('art/'+name+'.png');
 if(atlas.width!==1254||atlas.height!==1254)throw Error('Recheck slicing '+name);
 const full=createCanvas(1254,1254),g=full.getContext('2d');g.drawImage(atlas,0,0);
 const px=g.getImageData(0,0,1254,1254).data,frames=[],slots=[];
 const N=rows.length-1,sw=Math.floor(size/num),sh=Math.floor(size/N);
 const pack=createCanvas(sw*num,sh*N+(id==='sky'?390:0)),p=pack.getContext('2d');p.imageSmoothingQuality='high';
 for(let i=0;i<N;i++)for(let j=0;j<num;j++){
  const cuts=cols[i]||cols[0];
  let L=cuts[j+1],R=cuts[j],T=rows[i+1],B=rows[i];
  for(let y=rows[i];y<rows[i+1];y++)for(let x=cuts[j];x<cuts[j+1];x++){
    if(px[(x+1254*y)*4+3]<(id==='lamp'?198:120))continue;
    L=Math.min(L,x);R=Math.max(R,x);T=Math.min(T,y);B=Math.max(B,y);
  }
  L=Math.max(L-2,cuts[j]);T=Math.max(T-2,rows[i]);R=Math.min(R+3,cuts[j+1]);B=Math.min(B+3,rows[i+1]);
  if(R-L<110||B-T<110)throw Error('Empty cell');
  const k=Math.min((sw-6)/(R-L),(sh-6)/(B-T));
  const w=Math.floor((R-L)*k),h=Math.floor((B-T)*k),u=j*sw+Math.floor((sw-w)/2),v=i*sh+Math.floor((sh-h)/2);
  p.drawImage(atlas,L,T,R-L,B-T,u,v,w,h);frames.push([u,v,w,h]);slots.push([L,T,R-L,B-T]);
 }
 if(id==='sky'){
  const tower=await loadImage('art/sky-clouds.png');
  if(tower.width!==1254||tower.height!==1254)throw Error('Check cloud size');
  for(let i=0;i<2;i++){
    const u=177+i*211,v=sh*N+4,w=182,h=380;
    p.drawImage(tower,627*i+4,0,619,1254,u,v,w,h);
    frames.push([u,v,w,h]);slots.push([627*i+4,0,619,1254]);
  }
 }
 fs.writeFileSync(out+'atlas.png',pack.toBuffer('image/png'));
 fs.writeFileSync(out+'frames.json',JSON.stringify(frames));
 const entry={game:id,source:'art/'+name+'.png',atlas:[pack.width,pack.height],extra:id==='sky'?'art/sky-clouds.png':undefined,frames,slices:slots};
 const icon=createCanvas(512,512),ct=icon.getContext('2d');ct.imageSmoothingQuality='high';
 const [x,y,w,h]=[[140,391,380,380],[107,376,405,405],[0,278,526,526],[33,379,532,532],[42,330,445,445]][ids.indexOf(id)];
 ct.drawImage(m,x,y,w,h,0,0,512,512);fs.writeFileSync(out+'icon.jpg',icon.toBuffer('image/jpeg',88));
 return entry;
}
async function main(){
 const entries=[];for(let id of ids)entries.push(await build(id));
 const sheet=createCanvas(5*246,481+247);const ctx=sheet.getContext('2d');ctx.fillStyle='#13534b';ctx.fillRect(0,0,sheet.width,sheet.height);
 for(const [j,id] of ids.entries()){for(const [i,key] of ['home.jpg','stage.jpg','atlas.png'].entries()){
  const m=await loadImage('assets/'+id+'/'+key);ctx.drawImage(m,246*j+(i===1?123:0)+(id==='sky'&&i===2?40:0),i===2?482:0,i===2?id==='sky'?164:246:122,i===2?246:247)
 }
 const a=await loadImage('assets/'+id+'/icon.jpg');ctx.drawImage(a,246*j,247,246,234)
 }
 fs.writeFileSync('docs/美术速览.jpg',sheet.toBuffer('image/jpeg',94));
 fs.writeFileSync('art/manifest.json',JSON.stringify({source:{kind:'generated',tool:'OpenAI ImageGen',prompts:'art/prompts',notes:'Original backgrounds, mascots and artwork. The build slices two portrait panels, trims transparent gutters and packs sprites for Canvas.'},entries},null,2)+'\n');
}
main().catch(e=>{console.error(e);process.exitCode=1})
