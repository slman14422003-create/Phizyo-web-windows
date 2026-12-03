const BUILD='dev';
const PRECACHE=[];
const CACHE='myphizyo-'+BUILD;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async u=>{
      const res=await fetch(new Request(u,{cache:'reload'}));
      if(!res.ok)throw new Error(u);
      await cache.put(u,res);
    }));
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('myphizyo-')&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{if(event.data&&event.data.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;
  if(url.pathname.endsWith('/version.json'))return;
  if(req.mode==='navigate'){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const hit=await cache.match('./index.html',{ignoreSearch:true});
      if(hit)return hit;
      try{return await fetch(req)}catch{return (await cache.match('./offline.html'))||Response.error()}
    })());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const hit=await cache.match(req,{ignoreSearch:true});
    if(hit)return hit;
    try{
      const res=await fetch(req);
      if(res.ok&&res.type==='basic')cache.put(req,res.clone());
      return res;
    }catch{return Response.error()}
  })());
});
