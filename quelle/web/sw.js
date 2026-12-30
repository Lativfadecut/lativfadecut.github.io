// Hält die App auf dem Handy bereit, damit sie auch ohne Internet startet. Jede neue Fassung bekommt einen eigenen Speicher
const V='lfc-app-__V__',KERN=__KERN__;
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(KERN.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('lfc-app-')&&n!=V).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
const merken=async(r,a)=>{if(a.status==200&&a.type=='basic'){const c=await caches.open(V);await c.put(r,a.clone())}return a};
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url),S=self.registration.scope;if(r.method!='GET'||!r.url.startsWith(S)||u.pathname.endsWith('/angebot.json'))return;const kurz=u.origin+u.pathname;
 if(r.mode=='navigate'&&!u.pathname.includes('/spiel/')){e.respondWith((async()=>{const da=await caches.match(S);try{return await Promise.race([fetch(r),new Promise((_,n)=>da&&setTimeout(n,4000))])}catch(x){return da||Response.error()}})());return}
 e.respondWith(caches.open(V).then(c=>c.match(kurz)).then(d=>d||fetch(r.headers.has('range')||r.mode=='navigate'?kurz:r).then(a=>merken(kurz,a))))});
