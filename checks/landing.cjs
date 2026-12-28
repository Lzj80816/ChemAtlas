'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),repo=path.resolve(__dirname,'..');
require('../dist/data');
const context={atob,TextDecoder,TextEncoder};require('node:vm').runInNewContext(fs.readFileSync(path.join(root,'data.js'),'utf8'),context);assert(JSON.stringify(context.STRUCTURES)===JSON.stringify(STRUCTURES));
const links=[...fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
assert.equal(new Set(links).size,335);
let local=0;
for(const url of links){
 const target=new URL(url),relative=target.pathname.slice(1)||'index.html';
 const doc=fs.readFileSync(path.join(root,relative),'utf8');
 const obj=JSON.parse(doc.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
 assert.equal(obj.url,url);
 for(const k of ['og:title','og:description','og:image','og:url','twitter:card','twitter:image'])assert(doc.includes('"'+k+'"'));
 assert(doc.includes('rel="canonical" href="'+url+'"'));
 if(relative.startsWith('m/')){
  const r=COMPOUNDS.find(x=>'m/'+x.id+'.html'===relative);
  assert.equal(obj.molecularFormula,r.formula);assert.equal(obj.identifier,r.cas||undefined);
  assert(doc.includes('id="structure"><svg')&&doc.includes('<path')&&doc.includes('数据版本'));
 }
 const img=new URL(obj.image);const external=img.origin!==target.origin;
 if(!external)local++;else assert(img.href.startsWith('https://raw.githubusercontent.com/Lzj80816/ChemAtlas/main/social/'));
 const png=fs.readFileSync(path.join(external?repo:root,'social',path.basename(img.pathname)));
 assert(png.readUInt32BE(16)===1200&&png.readUInt32BE(20)===630);
}
console.log('Checked PNGs, page metadata and geometry',links.length,'same-origin cards',local);
