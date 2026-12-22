"""Build the cross-checked subset from an uninstalled chemicals 1.5.2 wheel.
python -m pip download --only-binary=:all: --no-deps -d outputs/props chemicals==1.5.2
python source/verify-properties.py
"""
from pathlib import Path
import csv,io,json,zipfile,subprocess
root=Path(__file__).resolve().parent.parent
source=root/'source'
z=zipfile.ZipFile(next((root/'outputs/props').glob('chemicals-1.5.2-*.whl')))
rows=json.loads(subprocess.check_output(['node','-e',"require('./dist/data.js');require('./dist/study-data.js');process.stdout.write(JSON.stringify(COMPOUNDS.map(r=>({...r,key:AtlasData.molecules[r.id].key}))))"],cwd=root))
manual=json.loads((source/'lab-cards.json').read_text('utf-8-sig'))
cas={r['cas'] for r in rows}
idb={}
for n in z.namelist():
    if 'chemical identifiers pubchem' in n or 'Inorganic db.tsv' in n:
        for l in z.open(n):
            t=l.decode('utf8').rstrip().split('\t')
            if len(t)>=7 and t[1] in cas:
                idb.setdefault(t[1],set()).add(t[6])
def read(name):
    m=next(n for n in z.namelist() if name in n)
    return {r['CAS'].replace('-',''):r for r in csv.DictReader(io.StringIO(z.read(m).decode()),delimiter='\t')}
tables={'org':read('Physical Constants of Organic'),'inorg':read('Physical Constants of Inorganic'),
        'nist':read('webbook_constants'),'yaws':read('Yaws Boiling'),'ons':read('OpenNotebook Melting'),
        'cccbdb':read('cccbdb.nist.gov Dipoles'),'poling':read('Poling Dipole')}
# Do not treat decomposition, mixed forms or hydrated salts as ordinary transitions.
excluded=set('尿素 缬氨酸 天冬酰胺 乙酸钠 柠檬酸 丙二酸 硼酸 亚磷酸 磷酸 硫酸 三氧化硫 过氧化氢 氢氧化锂 氯化亚铁 氯化铜 氯化钴 氯化亚铜 氯化锌 氯化钡 氯化钙 氯化镁 氯化锂 氯化银 溴化银 碘化银 二氧化氮 四氧化二氮 臭氧 乙酰胺 己二酸'.split())
records={}
for r in rows:
    c=r['cas']; key=c.replace('-','')
    if not r['key'] or idb.get(c)!= {r['key']} or r['zh'] in excluded or '·' in r['formula']:continue
    params={}
    for prop,others,limit in [('Tm',['nist','ons'],1.5),('Tb',['nist','yaws'],1.0),('dipole_moment',['poling'],.06)]:
        if prop!='dipole_moment' and c in manual:continue
        if prop=='Tb' and r['zh'] in ('硝酸','甘油','丙烯酸','甲醛'):continue
        primary=['cccbdb'] if prop=='dipole_moment' else ['org','inorg']
        observed={s:float(tables[s][key][prop]) for s in primary+others if tables[s].get(key,{}).get(prop)}
        if not (set(primary)&set(observed) and set(others)&set(observed)):continue
        if max(observed.values())-min(observed.values())>limit+1e-9:continue
        if min(observed.values())<0:continue
        params[prop]=observed
    if params:
        records[c]={'id':r['id'],'key':r['key'],'values':params}
for rec in records.values():
    v=rec['values']
    if 'Tm' in v and 'Tb' in v:assert max(v['Tm'].values())<min(v['Tb'].values())
print(len(records),'records,',len(set(records)|set(manual)),'total',sum(len(r['values']) for r in records.values()),'cross-checks')
(source/'property-checks.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
