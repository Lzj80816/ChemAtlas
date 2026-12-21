// Public site entry point. The build inserts only the listed, public web resources.
const assets=/*ATLAS_FILES*/{};
const site='https://chematlas-lab-cn.purplefalcon128.chatgpt.site';
const mirror='https://chematlas-cn.deed.page';
async function recognize(request,url){
 const origin=request.headers.get('Origin');
 if(![site,mirror].includes(origin))return new Response(null,{status:403});
 const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'no-store','Content-Type':'application/json','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
 const fail=(status,reason='invalid')=>new Response(JSON.stringify({reason}),{status,headers});
 let stage='image';
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('text/plain'))return fail(405);
 const size=Number(request.headers.get('content-length'));
 if(!(size>32&&size<=2500000))return fail(413);
 try{
   const bytes=new Uint8Array(await request.arrayBuffer());
   const v=new DataView(bytes.buffer);
   if(bytes.length!==size||v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(12)!==0x49484452||v.getUint32(16)>1600||v.getUint32(20)>1600)return fail(400);
   stage='form';
   const boundary='----atlas'+crypto.randomUUID().replace(/-/g,''),enc=new TextEncoder();
   const before=enc.encode('--'+boundary+'\r\nContent-Disposition: form-data; name="hand_drawn"\r\n\r\n'+(url.searchParams.get('hand')==='1'?'true':'false')+'\r\n--'+boundary+'\r\nContent-Disposition: form-data; name="file"; filename="structure.png"\r\nContent-Type: image/png\r\n\r\n');
   const after=enc.encode('\r\n--'+boundary+'--\r\n');
   const form=new Uint8Array(before.length+bytes.length+after.length);
   form.set(before);form.set(bytes,before.length);form.set(after,before.length+bytes.length);
   stage='service';
   const r=await fetch('https://api.naturalproducts.net/v1/ocsr/process-upload',{method:'POST',headers:{'content-type':'multipart/form-data; boundary='+boundary,'accept':'application/json'},body:form,redirect:'manual'});
   if(!r.ok)return fail(502,'service-'+r.status);
   stage='decode';
   const res=await r.json();
   if(!Array.isArray(res.smiles)||res.smiles.length!==1||typeof res.smiles[0]!=='string'||res.smiles[0].length>500)return fail(422);
   return new Response(JSON.stringify({smiles:res.smiles[0]}),{headers});
 }catch(e){console.error('structure lookup',stage,e.name);return fail(502,stage);}
}
export default {async fetch(request){
  const u=new URL(request.url);
  if(u.pathname==='/api/structure')return recognize(request,u);
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
  const record=assets[u.pathname==='/'?'/index.html':u.pathname];
  if(!Array.isArray(record))return new Response('Not found',{status:404});
  const [type,zipped,b64]=record;
  const headers={'Content-Type':type,'Cache-Control':type.startsWith('text/html')?'no-cache':'public, max-age=600','X-Content-Type-Options':'nosniff'};
  if(request.method==='HEAD')return new Response(null,{headers});
  const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  return new Response(zipped?new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')):bytes,{headers});
}};
