// AI编写：仅缓存本站静态GET资源，不缓存用户上传图片。
const CACHE='pedestrian-web-r3-20261230',BASE=new URL('./',self.location).href;
const SHELL=['index.html','upload.html','site.css','site.js','upload.js','detect-worker.js','runtime-budget.json','samples/index.json','sealed-test-hashes.json','models/manifest.json','favicon.ico'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(p=>new Request(new URL(p,BASE),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('pedestrian-')&&name!==CACHE)await caches.delete(name);await self.clients.claim();})()));
function hit(response){const headers=new Headers(response.headers);headers.set('X-Local-Cache','HIT');headers.delete('content-encoding');headers.delete('content-length');return new Response(response.body,{status:response.status,headers});}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);if(request.method!=='GET'||!url.href.startsWith(BASE))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE),cached=await cache.match(request,{ignoreSearch:true}),dynamic=/\.(html|js|json)$/.test(url.pathname);
  if(cached&&!dynamic)return hit(cached);
  try{const response=await fetch(request);if(response.ok){try{await cache.put(request,response.clone());}catch{for(const client of await self.clients.matchAll())client.postMessage({type:'cache-warning',text:'缓存空间不足，仍可在线检测。'});}}return response;
  }catch(error){if(cached)return hit(cached);throw error;}
 })());
});
