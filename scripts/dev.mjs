import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'dist');
const port=Number(process.env.PORT||8080);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.woff':'font/woff','.woff2':'font/woff2','.svg':'image/svg+xml'};
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');
  let p=path.join(root,decodeURIComponent(u.pathname));
  if(!p.startsWith(root)){res.writeHead(403).end();return}
  if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');
  if(!fs.existsSync(p)){res.writeHead(404).end('not found');return}
  const ext=path.extname(p);
  res.writeHead(200,{'content-type':types[ext]||'application/octet-stream','cache-control':'no-cache'});
  fs.createReadStream(p).pipe(res);
}).listen(port,()=>console.log('http://localhost:'+port));
