// Generate social cards from the same local 2D paths as the viewer. Run from repository root.
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path');
require('../dist/data');require('../dist/study-data');require('../dist/experimental');
const topics=require('./topics.json');
(async()=>{
 const out='social';fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const p=await browser.newPage();
 for(const [key,slug,title,pitch] of [...Object.entries(topics).map(([key,a])=>['topic-'+key,...a]),...COMPOUNDS.map(r=>[r.id,r.id,r.zh,Experiments[r.id]?'实测谱图 · 结构与来源':AtlasData.cards[r.cas]?'查结构 · 核对实验物性':'从结构式读懂分子'])]){
 const r=COMPOUNDS.find(x=>x.id===slug);
 const png=await p.evaluate(async({title,pitch,r,data})=>{
  const c=document.createElement('canvas');c.width=1200;c.height=630;
  const g=c.getContext('2d'),navy='#12284d',blue='#155cdf',teal='#00786f';
  g.fillStyle='#eff6ff';g.fillRect(0,0,1200,630);
  g.fillStyle='white';g.beginPath();g.roundRect(614,44,543,542,40);g.fill();
  function label(str,x,y,size,color,width=520){
   do{g.font='bold '+size--+'px "Microsoft YaHei",Arial,sans-serif'}while(g.measureText(str).width>width&&size>19);
   g.fillStyle=color;g.fillText(str,x,y,width)
  }
  label('ChemAtlas    /    分子图鉴',58,101,34,blue);
  label(title,58,260,76,navy);
  label(r.formula.replace(/\d/g,x=>'₀₁₂₃₄₅₆₇₈₉'[x]),58,351,64,teal);
  label(pitch,58,469,36,navy);
  label('CAS  '+r.cas+'     /     '+r.en,58,542,26,'#526987');
  const [w,h,d]=data,img=new Image;
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${w+8} ${h+8}" width="940" height="940">${d}</svg>`);
  await img.decode();g.drawImage(img,650,82,470,470);
  return c.toDataURL().split(',')[1];
 },{title,pitch,r,data:STRUCTURES[slug][0]});
 fs.writeFileSync(path.join(out,key+'.png'),Buffer.from(png,'base64'));
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
