'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const port=Number(process.env.PORT||65282);
const file=path.resolve(__dirname,'../preview/index.html');
const server=http.createServer((req,res)=>{
  const url=(req.url||'/').split('?')[0];
  if(url==='/favicon.ico'){res.writeHead(204);res.end();return}
  if(!['/','/index.html','/review.html'].includes(url)){res.writeHead(404);res.end('Not found');return}
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
  fs.createReadStream(url==='/review.html'?path.join(path.dirname(file),'review.html'):file).pipe(res);
});
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
