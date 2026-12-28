"""Build crawlable HTML without browser-side JavaScript. Prefer same-origin social cards."""
from pathlib import Path
import json,html,shutil,subprocess,re
e=lambda x:html.escape(str(x),quote=True)
def meta(url,title,desc,image,kind='WebSite',extra=None):
 obj={'@context':'https://schema.org','@type':kind,'name':title,'description':desc,'url':url,'image':image,**(extra or {})}
 tags=['<link rel="canonical" href="'+e(url)+'">','<meta name="description" content="'+e(desc)+'">']
 for prop,d in [('property',dict(title=title,description=desc,url=url,image=image,type='website',site_name='ChemAtlas',**{'image:width':1200,'image:height':630})),('name',dict(card='summary_large_image',title=title,description=desc,image=image))]:
  for k,v in d.items():tags.append('<meta '+prop+'="'+('og' if prop=='property' else 'twitter')+':'+k+'" content="'+e(v)+'">')
 tags.append('<script type="application/ld+json">'+json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+'</script>')
 return ''.join(tags)
def build(out,base,rows,d,urls):
 topics=json.loads((d.parent/'source/topics.json').read_text('utf8'))
 cards=json.loads((d.parent/'source/lab-cards.json').read_text('utf8'))
 structures=json.loads((d/'data.js').read_text('utf8').splitlines()[3].split('=',1)[1].strip().rstrip(';'))
 specs=json.loads((d/'experimental.js').read_text('utf8').split('=',1)[1].strip().rstrip(';'))
 data={r['id']:r for r in rows}
 local=set('ethanol caffeine water acetone benzene acetic-acid glucose aspirin sulfuric-acid methanol sodium-hydroxide hydrogen-peroxide dimethyl-ether ethyl-acetate'.split())
 local.update('topic-'+k for k in topics)
 local.update(list(specs)[:43])
 def preview(key):
  name='social/'+key+'.png'
  if key in local:
   (out/'social').mkdir(exist_ok=True)
   shutil.copyfile(d.parent/name,out/name)
   return base+'/'+name
  return 'https://raw.githubusercontent.com/Lzj80816/ChemAtlas/main/'+name
 def svg(k):
  w,h,p=structures[k][0]
  p=re.sub(r' d="([^"]+)"',lambda m:' d="'+re.sub(' *([MLQCZ]) *',r'\1',m[1])+'"',p)
  return f'<svg role="img" aria-label="{e(data[k]["zh"])} 结构图" viewBox="-4 -4 {w+8} {h+8}">{p}</svg>'
 def landing(k,path,title,desc,body,kind='WebPage',extra=None):
  url=base+'/'+path;urls.append(url);image=preview(k)
  a='''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#2264ef"><link rel="icon" href="../assets/logo.svg"><link rel="stylesheet" href="../style.css">'''
  a+='<title>'+e(title)+'</title>'+meta(url,title,desc,image,kind,extra)+'</head><body><main class="wrap subpage landing22"><a class="link" href="../">分子图鉴　/　ChemAtlas</a>'+body+'</main></body></html>'
  (out/path).write_text(a,'utf8')
 for r in rows:
  k=r['id'];assert re.fullmatch('[a-z0-9-]+',k)
  name,form,cas=r['zh'],r['formula'],r['cas'] or ''
  title=name+' '+form+' · '+r['en']+' | ChemAtlas'
  fields=[];c=cards.get(cas)
  blocks='<dl><dt>CAS</dt><dd>'+e(cas or '—')+'</dd><dt>分子式</dt><dd>'+e(form)+'</dd>'
  if c:
   for label,v in c['fields']:
    blocks+='<dt>'+e(label)+'</dt><dd>'+e(v)+'</dd>'
    fields.append(label+' '+v)
  blocks+='</dl>'
  if c:blocks+='<p><a class="link" href="'+e(c['source'])+'">'+e(c['scope'])+' ↗</a></p>'
  if c and c.get('sds'):blocks+='<p><a class="link" href="'+e(c['sds'])+'">产品 SDS ↗</a>　'+e(c['form'])+'</p>'
  desc=' · '.join([name+'结构式',form,'CAS '+cas]+fields[:2])+'。'+r['description'][:60]
  extra={'molecularFormula':form,'alternateName':r['en']}
  if cas:extra['identifier']=cas
  if r.get('key'):extra['inChIKey']=r['key']
  if r.get('smiles'):extra['smiles']=r['smiles']
  action='<a class="primary" href="../#m/'+k+'">结构与模型</a><a class="soft" href="../?view=research#m/'+k+'">科研速查</a>'
  if k in specs:action+='<a class="soft" href="../#spectra/'+k+'">实测谱图</a>'
  if not c:blocks+='<p>物性原表待核验。请在科研速查中核对资料范围。</p>'
  body=f'''<h1>{e(name)} · {e(r["en"])}</h1><div class="landingGrid"><div id="structure">{svg(k)}</div><section>{blocks}<p>{e(r["description"])}</p></section></div><div class="act">{action}</div><p>SMILES　{e(r.get("smiles") or "—")}<br>{e(r.get("key") or "")}</p><small>数据版本 {r["version"]}</small>'''
  landing(k,'m/'+k+'.html',title,desc,body,'MolecularEntity',extra)
 (out/'topic').mkdir(exist_ok=True)
 for key,(k,label,desc) in topics.items():
  title=label+' · ChemAtlas'
  if key=='home':
   p=out/'index.html';s=p.read_text('utf8')
   s=re.sub('<meta name="description"[^>]+>',lambda m:meta(base+'/',title,'分子图鉴 · '+desc+'。输入名称、分子式或 CAS，查阅结构、物性与来源。',preview('topic-home')),s)
   links=''.join('<a href="topic/'+a+'.html">'+e(b[1])+'</a> 'for a,b in topics.items() if a!='home')
   p.write_text(s.replace('</noscript>',links+'</noscript>'),'utf8')
   continue
  r=data[k];body=f'''<h1>{label}</h1><p>{desc}</p><div id="structure">{svg(k)}</div><p>示例　<a href="../m/{k}.html">{e(r['zh'])} · {e(r['formula'])}</a></p><a href="../#{key}" class="primary">进入{label}</a>'''
  landing('topic-'+key,'topic/'+key+'.html',title,desc,body)
