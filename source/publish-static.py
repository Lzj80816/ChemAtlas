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
# Store the large, highly repetitive RDKit geometry once in compressed form.
# Synchronous inflation preserves script order and the original JSON values.
import base64,gzip
path=out/'data.js'
head,raw=path.read_text('utf8').split('globalThis.STRUCTURES=',1)
encoded=base64.b64encode(gzip.compress(raw.strip().rstrip(';').encode(),mtime=0)).decode()
lic=(source/'fflate.LICENSE').read_text('utf8')
loader=(source/'fflate.umd.js').read_text('utf8')
path.write_text(head+'/*'+lic+'*/\n'+loader+';\nglobalThis.STRUCTURES=JSON.parse(fflate.strFromU8(fflate.gunzipSync(Uint8Array.from(atob("'+encoded+'"),c=>c.charCodeAt(0)))));\n','utf8')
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
from landing import build
build(out,base,rows,d,urls)
size=(out/'chematlas-offline.zip').stat().st_size/1000000
idx.write_text(idx.read_text('utf8').replace('download>离线包','download id="zip22">离线包 '+rows[0]['version']+' · '+format(size,'.2f')+' MB'),'utf8')
(out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+u+'</loc></url>' for u in urls)+'</urlset>','utf8')
(out/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: '+base+'/sitemap.xml\n','utf8')
types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.zip':'application/zip','.gz':'application/gzip','.xml':'application/xml','.txt':'text/plain','.json':'application/json'}
manifest=[dict(path=p.relative_to(out).as_posix(),sha256=hashlib.sha256(p.read_bytes()).hexdigest(),size=p.stat().st_size,content_type=types[p.suffix]) for p in sorted(out.rglob('*')) if p.is_file()]
out.with_suffix('.json').write_text(json.dumps(manifest),'utf8')
print(len(manifest),sum(x['size'] for x in manifest))
