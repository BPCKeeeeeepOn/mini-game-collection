'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const port=Number(process.env.PORT||65431);
const routes=new Set(['index','cat','sky','jelly','lamp','sea'].map(k=>'/'+k+'.html'));
http.createServer((req,res)=>{
 const u=req.url.split('?')[0],p=u==='/'?'/index.html':u;
 if(p==='/favicon.ico'){res.writeHead(204);res.end();return}
 if(!routes.has(p)||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
 const file=path.join(__dirname,'..','site',p);if(!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':'text/html;charset=utf-8','cache-control':'no-store','content-length':fs.statSync(file).size});
 if(req.method==='HEAD'){res.end();return}
 fs.createReadStream(file).pipe(res)
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
