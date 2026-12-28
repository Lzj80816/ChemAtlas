// Standalone Cloudflare Worker. No read endpoint or credentials in the client.
const site='https://chematlas-cn.deed.page';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
 'Access-Control-Allow-Origin':site,'Access-Control-Allow-Methods':'POST, OPTIONS',
 'Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600',
 'X-Content-Type-Options':'nosniff','Vary':'Origin'};
const reply=(status,code,extra={})=>new Response(status===204?null:JSON.stringify({code,...extra}),{status,headers});
const valid=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(s.replace(/\r\n?/g,'\n'));
async function read(req){
 if(Number(req.headers.get('content-length'))>16000)return;
 const reader=req.body?.getReader();if(!reader)return;
 const text=new TextDecoder('utf-8',{fatal:true});
 let n=0,v='';
 for(;;){
  const chunk=await reader.read();if(chunk.done)break;
  if((n+=chunk.value.length)>16000){await reader.cancel();return}
  v+=text.decode(chunk.value,{stream:true});
 }
 return JSON.parse(v+text.decode());
}
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname;
  if(path==='/')return Response.redirect(site+'/#home',302);
  if(path!=='/feedback')return reply(404,'missing');
  if(!['POST','OPTIONS'].includes(req.method))return reply(405,'write_only');
  if(req.headers.get('Origin')!==site)return reply(403,'origin');
  if(req.method==='OPTIONS')return reply(204);
  if(req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(415,'format');
  let b;
  try{b=await read(req)}catch{return reply(400,'invalid')}
  if(!b||typeof b!=='object'||!valid(b.details,1500)||!b.details.trim()||
     !['bug','data','idea','other'].includes(b.category)||
     !valid(b.steps,900)||!valid(b.expected,600)||!valid(b.source,500)||
     !valid(b.ticket,36)||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(b.ticket)||
     !valid(b.page,90)||!/^#[a-z]{1,24}(?:\/[a-z0-9_-]{1,55})?$/.test(b.page)||
     !valid(b.version,24)||!/^\d{4}\.\d{1,2}\.\d{1,2}\.\d{1,5}$/.test(b.version)||
     !['zh','en'].includes(b.locale)||!['mobile','tablet','desktop'].includes(b.layout)||
     b.website!=='')return reply(422,'invalid');
  try{
   const db=env.DB,now=Math.floor(Date.now()/1000);
   // Bucket-scoped marker, never store IP addresses in feedback. Reset at ten-minute boundaries.
   const bucket=Math.floor(now/600),ip=req.headers.get('CF-Connecting-IP')||'shared';
   const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(bucket+'/'+ip));
   const stamp=Array.from(new Uint8Array(buf).slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');
   const q=(sql,...args)=>db.prepare(sql).bind(...args);
   const [,added,,match]=await db.batch([
    q('DELETE FROM submission_limits WHERE expires<=?',now),
    q(`INSERT INTO feedback(ticket,submitted,category,page,details,steps,expected,source,version,locale,layout)
       SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE
       (SELECT COUNT(*) FROM submission_limits WHERE stamp=?)<12 AND
       (SELECT COUNT(*) FROM feedback WHERE submitted>=?)<120
       ON CONFLICT(ticket) DO NOTHING`,b.ticket,now,b.category,b.page,b.details.trim(),b.steps.trim(),
       b.expected.trim(),b.source.trim(),b.version,b.locale,b.layout,stamp,now-60),
    q('INSERT INTO submission_limits(stamp,expires) SELECT ?,? WHERE changes()=1',stamp,(bucket+1)*600),
    q('SELECT 1 AS saved FROM feedback WHERE ticket=? AND category=? AND page=? AND details=? AND steps=? AND expected=? AND source=?',b.ticket,b.category,b.page,b.details.trim(),b.steps.trim(),b.expected.trim(),b.source.trim())
   ]);
   if(!match.results.length)return reply(429,'busy');
   return reply(added.meta.changes?201:200,'saved',{ticket:b.ticket});
  }catch{return reply(503,'unavailable')}
 }
};
