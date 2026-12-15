const V="krive-v1",SCOPE="/krive-app/app/";
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("krive-")&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const put=(r,res)=>{if(res&&res.ok){const c=res.clone();caches.open(V).then(ca=>ca.put(r,c))}return res};
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url);
  if(u.origin!==location.origin||!u.pathname.startsWith(SCOPE))return;
  if(u.pathname.includes("/_next/static/")){
    e.respondWith(caches.match(r).then(c=>c||fetch(r).then(res=>put(r,res))));return}
  e.respondWith(fetch(r).then(res=>put(r,res)).catch(()=>caches.match(r).then(c=>c||(r.mode==="navigate"?caches.match(SCOPE):void 0)).then(c=>c||Response.error())))});
