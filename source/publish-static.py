"""Build an allowlisted public static directory. Usage: python source/publish-static.py OUT"""
import json,sys,shutil,hashlib,subprocess,html,zipfile,re,tempfile,os
from pathlib import Path
source=Path(__file__).resolve().parent
d=source.parent/'dist'
out=Path(sys.argv[1]).resolve()
assert not out.exists() or not any(out.iterdir()),'Choose an empty output directory'
out.mkdir(exist_ok=True,parents=True)
base=os.environ.get('ATLAS_SITE','https://chematlas-cn.deed.page').rstrip('/')
assert re.fullmatch(r'https://[a-zA-Z0-9.-]+',base)
readers=json.loads((d/'reader-map.js').read_text('utf8').split('=',1)[1].strip().rstrip(';'))
files=['index.html','style.css','manifest.webmanifest','readers/licenses.txt','assets/hero.webp','assets/logo.svg','assets/icon192.png','assets/icon512.png']+[x[0] for x in readers.values()]+[f.name for f in d.glob('*.js')]
for f in files:
 assert '..' not in f and not Path(f).is_absolute()
 (out/f).parent.mkdir(exist_ok=True,parents=True)
 shutil.copyfile(d/f,out/f)
idx=out/'index.html'
idx.write_text(idx.read_text('utf8').replace('<button id="about">','<a href="chematlas-offline.zip" download>离线包</a><button id="about">'),'utf8')
with tempfile.TemporaryDirectory() as tmp:
 p=Path(tmp)/'分子图鉴.html'
 subprocess.run([sys.executable,str(source/'portable.py'),str(p)],check=True)
 with zipfile.ZipFile(out/'chematlas-offline.zip','w',zipfile.ZIP_DEFLATED,compresslevel=9) as bundle:bundle.write(p,p.name)
rows=json.loads(subprocess.check_output(['node','-e',"require('./data');require('./study-data');console.log(JSON.stringify(COMPOUNDS.map(r=>({...r,key:AtlasData.molecules[r.id]?.key,version:AtlasData.version}))))"],cwd=d))
out.joinpath('m').mkdir()
fields=['id','zh','en','formula','cas','smiles','key','version']
dataset=[{k:r.get(k) for k in fields} for r in rows]
schema={'$schema':'https://json-schema.org/draft/2020-12/schema','type':'array','items':{'type':'object','required':fields,'properties':{k:{'type':['string','null']} for k in fields}}}
(out/'molecules.json').write_text(json.dumps(dataset,ensure_ascii=False,separators=(',',':')),'utf8')
(out/'schema.json').write_text(json.dumps(schema),'utf8')
urls=[base+'/']
for r in rows:
 k=r['id'];assert re.fullmatch('[a-z0-9-]+',k)
 url=base+'/m/'+k+'.html';urls.append(url)
 title=html.escape(r['zh']+' '+r['formula']+' · '+r['en']+' | ChemAtlas')
 desc=html.escape(r['description'])
 page=f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{title}</title><link rel="icon" href="../assets/logo.svg"><link rel="canonical" href="{url}"><meta name="description" content="{desc}"><link rel="stylesheet" href="../style.css"><main class="wrap subpage"><div class="panel evidence"><a href="../" class="link">分子图鉴　/　ChemAtlas 2.0</a><h1>{title}</h1><p>{desc}</p><p>CAS {html.escape(r['cas'])} · {html.escape(r.get('key') or '')}</p><p>SMILES　{html.escape(r['smiles'] or '—')}</p><div class="act"><a class="primary" href="../#m/{k}">查看结构与模型</a><a class="soft" href="../?view=research#m/{k}">科研物性与来源</a></div><p>数据版本 {r['version']}</p><div id="structure"></div></div></main><script defer src="../data.js"></script><script defer src="../static-card.js"></script></html>'''
 (out/'m'/(k+'.html')).write_text(page,'utf8')
(out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+u+'</loc></url>' for u in urls)+'</urlset>','utf8')
(out/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: '+base+'/sitemap.xml\n','utf8')
types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.zip':'application/zip','.gz':'application/gzip','.xml':'application/xml','.txt':'text/plain','.json':'application/json'}
manifest=[dict(path=p.relative_to(out).as_posix(),sha256=hashlib.sha256(p.read_bytes()).hexdigest(),size=p.stat().st_size,content_type=types[p.suffix]) for p in sorted(out.rglob('*')) if p.is_file()]
out.with_suffix('.json').write_text(json.dumps(manifest),'utf8')
print(len(manifest),sum(x['size'] for x in manifest))
