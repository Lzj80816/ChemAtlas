"""Regenerate local identifiers and round-trip checked 2D exchange files."""
import sys, json, subprocess
from pathlib import Path
root=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(root/'build/lib'))
from rdkit import Chem, rdBase
from rdkit.Chem import rdDepictor, Lipinski
def local(name):
    return json.loads((root/'source'/name).read_text(encoding='utf-8-sig'))
rows=json.loads(subprocess.check_output(['node','-e',"require('./dist/data.js');process.stdout.write(JSON.stringify(COMPOUNDS))"],cwd=root))
molecules={}
for r in rows:
    m=Chem.MolFromSmiles(r['smiles'])
    if not m: continue
    m.SetProp('_Name',r['id'])
    rdDepictor.Compute2DCoords(m)
    block=Chem.MolToMolBlock(m)
    back=Chem.MolFromMolBlock(block)
    d={}
    if back and Chem.MolToSmiles(back)==Chem.MolToSmiles(m):
        d['mol']=block
    else: print('Excluded from structure export',r['id'])
    try:
        d['inchi']=Chem.MolToInchi(m)
        d['key']=Chem.InchiToInchiKey(d['inchi']) if d['inchi'] else ''
    except Exception: pass
    if r['kind']=='有机物':
        d['hb']=[Lipinski.NumHDonors(m),Lipinski.NumHAcceptors(m)]
    molecules[r['id']]=d
data=dict(version='2026.12.22.1',rdkit=rdBase.rdkitVersion,molecules=molecules,cards=local('lab-cards.json'),period=local('period-data.json'))
(root/'dist/study-data.js').write_text('globalThis.AtlasData='+json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+';\n',encoding='utf8')
print('records / MOL / InChIKey',len(molecules),sum('mol' in d for d in molecules.values()),sum(bool(d.get('key')) for d in molecules.values()))
