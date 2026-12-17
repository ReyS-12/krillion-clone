const version="dive-20261216-ocean-v8";
const scripts=["pages-bank","journal","collection","core","app","broad","content","accessible","questions-c","questions-d","scene","sound","store","party","group-dive","rooms","party-rules"].map(p=>"/assets/"+p+".js");
const styles=["ocean.css","multiplayer.css","party.css","styles.css","fonts/press-start-2p.woff2","fonts/vt323.woff2"].map(p=>"/assets/"+p);
const paths=["/","/puffer.svg","/sub.svg","/favicon.svg","/site.webmanifest","/horizon.svg","/party.html",...scripts,...styles];
self.addEventListener("install",event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(paths))));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith("dive-")&&key!==version)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=="GET"||url.origin!==location.origin||!paths.includes(url.pathname))return;
  event.respondWith(fetch(event.request).catch(()=>caches.match(url.pathname)));
});
