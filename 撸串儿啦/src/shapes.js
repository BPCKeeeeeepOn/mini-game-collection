'use strict';
// Use just the path operations provided by 2D canvas on both WeChat hosts.
function ellipse(c,x,y,rx,ry,angle,start,end){
  c.save();c.translate(x,y);if(angle)c.rotate(angle);c.scale(rx,ry);
  c.arc(0,0,1,start,end);c.restore();
}
function rounded(c,x,y,w,h,r){
  const t=Math.min(r,w/2,h/2);
  c.moveTo(x+t,y);c.lineTo(x+w-t,y);c.quadraticCurveTo(x+w,y,x+w,y+t);
  c.lineTo(x+w,y+h-t);c.quadraticCurveTo(x+w,y+h,x+w-t,y+h);
  c.lineTo(x+t,y+h);c.quadraticCurveTo(x,y+h,x,y+h-t);
  c.lineTo(x,y+t);c.quadraticCurveTo(x,y,x+t,y);c.closePath();
}
function backdrop(c,img,sx,sy,sw,sh,dx,dy,dw,dh){
  const x=img.width/941,y=img.height/1671;
  c.drawImage(img,sx*x,sy*y,Math.min(sw*x,img.width-sx*x),Math.min(sh*y,img.height-sy*y),dx,dy,dw,dh);
}
function ink(c){
  const rect=(x,y,w,h,r,fill,stroke,line=3)=>{
    c.beginPath();rounded(c,x,y,w,h,r);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
  };
  const circle=(x,y,r,fill,stroke,lw=3)=>{
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
  };
  const fade=(y,h,...colors)=>{
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((q,i)=>g.addColorStop(i/(colors.length-1),q));return g;
  };
  const text=(value,x,y,size,color='#ffefc4',weight=700,align='center',outline='',maxWidth=0)=>{
    c.save();c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
    const t=String(value);
    const style=(weight>=700?'bold ':'normal '),face='px "PingFang SC","Microsoft YaHei","Heiti SC","Heiti TC",sans-serif';
    c.font=style+size+face;
    if(maxWidth){
      const width=c.measureText(t).width;
      if(width>maxWidth)c.font=style+Math.floor(size*maxWidth/width)+face;
    }
    if(outline){c.lineJoin='round';c.lineWidth=Math.max(3,size*.1);c.strokeStyle=outline;c.strokeText(t,x,y)}
    c.fillText(t,x,y);c.restore();
  };
  const path=(points,fill,stroke,width=5,close=false)=>{
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(close||fill)c.closePath();
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.lineCap='round';c.lineJoin='round';c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  };
  function star(x,y,r,on=true){
    let v=[];for(let i=0;i<10;i++){
      const a=-Math.PI/2+i*Math.PI/5,t=i%2?r*.5:r;
      v.push([x+Math.cos(a)*t,y+Math.sin(a)*t]);
    }
    path(v,on?fade(y-r,2*r,'#fffca2','#ffc032','#ec7a15'):'#aa7950',on?'#883709':'#855536',Math.max(2,r*.1),true);
    if(on)path([[x-r*.54,y-r*.21],[x-r*.17,y-r*.25],[x,y-r*.66]],null,'#fffcb6',r*.09);
  }
  function icon(type,x,y,side,col='#ffeeba'){
    c.save();c.translate(x,y);c.scale(side/48,side/48);c.strokeStyle=col;c.fillStyle=col;c.lineCap='round';c.lineJoin='round';c.lineWidth=4;
    const line=(...p)=>path(p,null,col,4);
    const arc=(r,lo,hi)=>{c.beginPath();c.arc(0,0,r,lo,hi);c.stroke()};
    if(type==='pause'){for(let i of [-8,8])rect(i-5,-16,10,32,4,col)}
    if(type==='back')line([6,-15],[-9,0],[6,15]);
    if(type==='next')line([-6,-15],[9,0],[-6,15]);
    if(type==='close'){line([-12,-12],[12,12]);line([12,-12],[-12,12])}
    if(type==='check')line([-15,0],[-5,11],[16,-12]);
    if(type==='play')path([[-10,-16],[16,0],[-10,16]],col);
    if(type==='lock'){
      rect(-14,-3,28,21,5,col);c.beginPath();c.arc(0,-5,10,Math.PI,Math.PI*2);c.stroke();circle(0,6,3.6,'#753611');
    }
    if(type==='sound'||type==='mute'){
      path([[-19,-6],[-11,-6],[0,-16],[0,16],[-11,6],[-19,6]],col);
      if(type==='sound'){arc(10,-.8,.8);arc(18,-.8,.8)}
      else{line([8,-6],[19,6]);line([8,6],[19,-6])}
    }
    if(type==='settings'){
      for(let n=0;n<8;n++){c.rotate(Math.PI/4);rect(-3.5,-20,7,9,1,col)}
      circle(0,0,15,col);circle(0,0,6,'#76320d');
    }
    if(type==='undo'){
      line([-6,-15],[-19,-4],[-6,7]);c.beginPath();c.moveTo(-18,-4);c.lineTo(4,-4);
      c.quadraticCurveTo(19,-4,19,15);c.stroke();
    }
    if(type==='again'){arc(16,-2.8,2.62);line([-16,-18],[-16,-4],[-3,-4])}
    if(type==='bulb'){
      arc(13,.6,Math.PI-.6+Math.PI);
      line([-10,9],[-6,14],[6,14],[10,9]);line([-4,20],[4,20]);line([0,13],[0,3],[-4,-1]);line([0,3],[4,-1]);
    }
    if(type==='map'){
      for(let x of [-16,1])for(let y of [-16,1])rect(x,y,14,14,3,col);
    }
    if(type==='book'){rect(-17,-16,34,32,4,null,col,4);line([-8,-15],[-8,16]);line([-1,-6],[10,-6]);line([-1,1],[8,1])}
    if(type==='home'){
      path([[-19,0],[0,-17],[19,0],[14,0],[14,15],[4,15],[4,4],[-4,4],[-4,15],[-14,15],[-14,0]],col);
    }
    if(type==='ice'){
      for(let i=0;i<6;i++){c.rotate(Math.PI/3);line([0,0],[0,-18]);line([-5,-13],[0,-8],[5,-13])}
    }
    if(type==='wheel'){arc(15,-.83,4.7);line([4,-20],[-3,-15],[5,-10]);circle(0,0,5,col)}
    if(type==='coal'){
      path([[-18,9],[-13,-10],[-1,-17],[15,-10],[19,6],[8,16],[-10,16]],col);
      path([[-10,-2],[-4,5],[8,-7]],null,'#723510',4);
    }
    c.restore();
  }
  return {rect,circle,text,fade,path,star,icon};
}
module.exports={ink,ellipse,rounded,backdrop};
