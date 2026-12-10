import http from 'node:http';
import {networkInterfaces} from 'node:os';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve(process.argv[2]??'.');
const port=Number(process.argv[3]??process.env.PORT??8123);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.bin':'application/octet-stream','.mp3':'audio/mpeg','.xml':'application/xml','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8'};
const bind=process.env.HOST||(process.argv.includes('--lan')||process.env.PORT?'0.0.0.0':'127.0.0.1');
http.createServer(async(req,res)=>{
 if(req.url==='/api/rooms'&&(req.method==='GET'||req.method==='HEAD')){
  res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(req.method==='HEAD'?undefined:JSON.stringify({status:'ok',release:'0.1-ebe765295d17',multiplayer:false}));return;
 }
 if(req.url?.startsWith('/api/rooms/')){
  res.writeHead(503,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify({error:'多人模式 · 敬請期待'}));return;
 }
 try{
  const url=new URL(req.url,'http://localhost');
  const path=resolve(root,'.'+decodeURIComponent(url.pathname),...(url.pathname.endsWith('/')?['index.html']:[]));
  if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}
  const data=await readFile(path);
  const headers={'Content-Type':mime[extname(path)]??'application/octet-stream','Cache-Control':'no-cache'};
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??'');
  if(range){
   const start=Number(range[1]),end=Math.min(range[2]?Number(range[2]):data.length-1,data.length-1);
   if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end();return;}
   res.writeHead(206,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+data.length,'Accept-Ranges':'bytes','Content-Length':end-start+1}).end(data.subarray(start,end+1));
  }else res.writeHead(200,{...headers,'Content-Length':data.length}).end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(404).end('Not found');}
}).listen(port,bind,()=>{console.log('http://127.0.0.1:'+port+'/');if(bind==='0.0.0.0')for(const list of Object.values(networkInterfaces()))for(const address of list)if(address.family==='IPv4'&&!address.internal)console.log('LAN: http://'+address.address+':'+port+'/');});


