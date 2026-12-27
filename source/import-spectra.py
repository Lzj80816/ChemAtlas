"""Build the local experimental index from cited upstream archives, never from predictions.
Usage: python source/import-spectra.py DIRECTORY. See docs/experimental.md.
"""
import csv,json,math,sys,zipfile,hashlib,re
from collections import defaultdict
from pathlib import Path
from rdkit.Chem import InchiToInchiKey
repo=Path(__file__).resolve().parents[1]
inputs=Path(sys.argv[1])
def js(name):
 return (repo/'dist'/name).read_text('utf8')
rows=json.loads(js('data.js').splitlines()[2].split('=',1)[1].strip().rstrip(';'))
data=json.loads(js('study-data.js').split('=',1)[1].strip().rstrip(';'))
byid={x['id']:x for x in rows}
bykey={m['key']:i for i,m in data['molecules'].items() if m.get('key')}
db=defaultdict(dict)
def table(name):
 with (inputs/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
  yield from csv.DictReader(f)
def number(x):
 try:
  x=float(x)
  if math.isfinite(x):return x
 except (TypeError,ValueError):pass
 return None
# ATR-FTIR: verify exact upstream archive and original sample identities (description Table 1).
archive=inputs/'ftir.zip'
assert hashlib.md5(archive.read_bytes()).hexdigest()=='a05e4284ff40bde805101ccc6851cedd'
samples={'ethanol':('ethanol','64-17-5'),'methanol':('methanol','67-56-1'),
 'anisol':('anisole','100-66-3'),'IPA':('isopropanol','67-63-0'),
 'cyclohexane':('cyclohexane','110-82-7'), # Cyclopentane excluded: archive metadata CAS mismatch.
 'n-pentane':('pentane','109-66-0'),'2-methylbutane':('isopentane','78-78-4'),
 'heptane':('heptane','142-82-5'),'isooctane':('isooctane','540-84-1'),
 'toluene':('toluene','108-88-3'),'2butanol-REP1':('2-butanol','78-92-2')}
with zipfile.ZipFile(archive) as z:
 for name,(key,cas) in samples.items():
  assert byid[key]['cas']==cas
  path=name+'.CSV'
  orig=sorted([list(map(float,row[:2])) for row in csv.reader(z.read(path).decode().splitlines()) if row])
  assert len(orig)>1000 and all(math.isfinite(x+y) for x,y in orig)
  assert all(a[0]<b[0] for a,b in zip(orig,orig[1:]))
  # Keep both extrema within each display bin, in acquisition-axis order.
  step=math.ceil(len(orig)/900)
  take={0,len(orig)-1}
  for i in range(0,len(orig),step):
   ids=range(i,min(i+step,len(orig)))
   for op in (min,max):take.add(op(ids,key=lambda j:orig[j][1]))
  db[key]['ir']=[dict(ref=path,count=len(orig),xy=[[round(orig[j][0],3),round(orig[j][1],6)] for j in sorted(take)])]
# BMRB experimental one-dimensional peak lists. Join intensities by the same list and peak IDs.
entries={}
for r in table('Chem_comp'):
 v=r['InChI_code']
 if v.startswith('InChI=1S/') and r['Entry_ID'].startswith('bmse'):
  k=InchiToInchiKey(v)
  if k in bykey:entries[r['Entry_ID']]=bykey[k]
def selected(name):
 for r in table(name):
  if r['Entry_ID'] in entries:yield r
def key(r):return (r['Entry_ID'],r['Spectral_peak_list_ID'],r['Peak_ID'])
intensities={key(r):(number(r['Intensity_val']),r['Measurement_method']) for r in selected('Peak_general_char')}
peaks=defaultdict(list)
for r in selected('Peak_char'):
 if r['Spectral_dim_ID']!='1':continue
 ppm=number(r['Chem_shift_val'])
 if ppm is None:continue
 val,method=intensities.get(key(r),(None,''))
 peaks[key(r)[:2]].append([ppm,val,method])
conditions=defaultdict(list)
for r in selected('Sample_condition_variable'):
 if r['Type'] in ['pH','temperature'] and number(r['Val']) is not None:
  conditions[r['Entry_ID'],r['Sample_condition_list_ID']].append(('pH ' if r['Type']=='pH' else 'T ')+r['Val']+(' '+r['Val_units'] if r['Type']=='temperature' else ''))
solvents=defaultdict(list)
for r in selected('Sample_component'):
 if r['Type'].lower()=='solvent':solvents[r['Entry_ID'],r['Sample_ID']].append(r['Mol_common_name'])
magnets={(r['Entry_ID'],r['ID']):r['Field_strength'] for r in selected('NMR_spectrometer')}
expts={(r['Entry_ID'],r['ID']):r['NMR_spectrometer_ID'] for r in selected('Experiment')}
seen=set()
for r in selected('Spectral_peak_list'):
 e,l=r['Entry_ID'],r['ID']
 if r['Number_of_spectral_dimensions']!='1' or r['Sf_framecode'] not in ['spectral_peak_1H','spectral_peak_13C']:continue
 kind='h' if r['Sf_framecode'].endswith('1H') else 'c'
 values=peaks[e,l]
 if not values or (entries[e],kind) in seen:continue
 if not all((-10<x<30 if kind=='h' else -50<x<300) for x,_,_ in values):continue
 ways={m for x,y,m in values}
 valid=len(ways)==1 and all(y is not None and y>0 for x,y,_ in values)
 mode=next(iter(ways)) if valid else ''
 freq=magnets.get((e,expts.get((e,r['Experiment_ID']))))
 notes=solvents[e,r['Sample_ID']]+conditions[e,r['Sample_condition_list_ID']]
 if freq:notes.append('B₀ (¹H) '+freq+' MHz')
 db[entries[e]][kind]=[dict(ref=e,peakList=l,conditions=' · '.join(notes),mode=mode,
  xy=sorted([[x,y if mode else 1] for x,y,_ in values]))]
 seen.add((entries[e],kind))
# MassBank. Restrict distribution to CC BY / CC0, exact full InChIKey match.
for file in sorted((inputs/'mb').iterdir()):
 if file.name not in byid:continue
 records=json.loads(file.read_text('utf8'))
 choices={}
 for r in records:
  if r.get('license') not in ('CC BY','CC0') or r.get('deprecated',{}).get('content'):continue
  k=data['molecules'][file.name]['key']
  if not any(x['database']=='INCHIKEY' and x['identifier']==k for x in r['compound'].get('link',[])):continue
  if not re.fullmatch(r'MSBNK-[a-zA-Z0-9_-]+',r['accession']):continue
  p=r['peak'];values=p['peak']['values']
  xy=sorted([[v['mz'],v['rel']] for v in values])
  if not 1<len(xy)<=1000 or len(xy)!=p['numPeak'] or not all(x>0 and y>=0 and math.isfinite(x+y) for x,y in xy) or not max(y for x,y in xy):continue
  kind='ms'
  ac=r['acquisition']
  ms=ac.get('mass_spectrometry',{})
  label=(ms.get('ms_type',''),ms.get('ion_mode',''))
  if label in choices:continue
  choices[label]=dict(ref=r['accession'],title=r['title'],author=', '.join(a['name'].strip() for a in r['authors']),rights=r['license'],credit=r.get('copyright',''),instrument=ac.get('instrument',''),xy=xy)
 if choices:db[file.name]['ms']=list(choices.values())[:3]
for key,v in db.items():
 v['identity']=data['molecules'][key].get('key')
for kind in ['ir','h','c','ms']:
 print(kind,sum(kind in v for v in db.values()),sum(len(v.get(kind,[])) for v in db.values()))
print('unique',len(db),'all techniques',[k for k,v in db.items() if 'ir' in v and ('h' in v or 'c' in v) and 'ms' in v])
target=repo/'dist'/'experimental.js'
target.write_text('globalThis.Experiments='+json.dumps(db,sort_keys=True,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<','\\u003c')+';\n',encoding='utf8')
print(target.stat().st_size)
