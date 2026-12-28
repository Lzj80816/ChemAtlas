'use strict';
const version='2026.12.28.1',core='atlas-core-'+version+'-4',extra='atlas-extra-'+version;
const url=p=>new URL(p,self.registration.scope).href;
const files=['./','index.html','manifest.webmanifest','assets/logo.svg','assets/icon192.png','assets/icon512.png','assets/hero.webp','style.css',...'data chem ball ui viewer lessons reactions mechanism reaction-page reader-map read desk lab towers plant thermodata process mixture flowsheet study-data modes atlas2-data experimental spectra language qr engage atlas2 app study synthesis vision-index vision retro retro-ui optical'.split(' ').map(p=>p+'.js')].map(url);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(core);
 await c.addAll(files.map(f=>new Request(f,{cache:'reload'})));
 // Assemble the cached document only. Preserve the host's HTML, policies and attribution.
 // Avoid a second speculative network read for the hero and stylesheet on offline reload.
 const [doc,css,image]=await Promise.all(['./','style.css','assets/hero.webp'].map(f=>c.match(url(f),{ignoreVary:true})));
 if(!doc||!css||!image)throw Error('Incomplete shell');
 const bytes=new Uint8Array(await image.arrayBuffer());
 let binary='';
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 const sheet=(await css.text()).replaceAll('assets/hero.webp','data:image/webp;base64,'+btoa(binary));
 if(/<\/style/i.test(sheet))throw Error('Cannot inline CSS');
 const shell=(await doc.text()).replace('<link rel="preload" as="image" href="assets/hero.webp">','')
    .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+sheet+'</style>');
 const headers=new Headers(doc.headers);
 for(const k of ['content-length','content-encoding','etag','last-modified'])headers.delete(k);
 await c.put(url('./'),new Response(shell,{headers}));
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if((k.startsWith('atlas-core-')||k.startsWith('atlas-extra-'))&&![core,extra].includes(k))await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin)return;
 if(r.mode==='navigate'&&[url('./'),url('index.html')].includes(u.origin+u.pathname)){
  e.respondWith(caches.open(core).then(c=>c.match(url('./'))).then(hit=>hit||fetch(r)));return;
 }
 if(files.includes(u.href)||u.href.startsWith(url('readers/'))&&!u.search){
  e.respondWith(caches.open(files.includes(u.href)?core:extra).then(c=>c.match(r)).then(hit=>hit||fetch(r)));
 }
});
