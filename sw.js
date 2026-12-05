const CACHE="covet-v1";
const HOSTS=["cdn.jsdelivr.net","fonts.googleapis.com","fonts.gstatic.com"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.add("./")).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  const u=new URL(r.url);
  const same=u.origin===location.origin;
  if(u.pathname.startsWith("/api/"))return;
  if(!same&&!HOSTS.includes(u.hostname))return;
  const save=res=>{if(res&&(res.ok||res.type==="opaque")){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res};
  if(r.mode==="navigate"){
    e.respondWith(fetch(r).then(save).catch(()=>caches.match(r,{ignoreSearch:true}).then(h=>h||caches.match("./"))));
    return;
  }
  e.respondWith(caches.match(r).then(hit=>{
    const net=fetch(r).then(save).catch(()=>hit);
    return hit||net;
  }));
});
