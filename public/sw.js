const version="dive-20261216-journal-v1";
const scripts=["pages-bank","journal","collection","core","app","broad","content","scene","sound","store","party"].map(p=>"/assets/"+p+".js");
const paths=["/","/puffer.svg","/sub.svg","/favicon.svg","/site.webmanifest","/horizon.svg","/assets/journal.css",...scripts,
  ...["styles.css","reef.css","fonts/press-start-2p.woff2","fonts/vt323.woff2"].map(p=>"/assets/"+p)];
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
