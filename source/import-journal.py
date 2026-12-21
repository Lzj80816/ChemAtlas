"""Standardize reaction SMILES from R. van der Lingen, DOI 10.5281/zenodo.23097616 (CC BY 4.0)."""
from pathlib import Path
import sys,re,hashlib,json
sys.path.insert(0,'build/lib')
from rdkit import Chem,RDLogger
RDLogger.DisableLog('rdApp.*')
data=Path('build/journal.txt').read_bytes()
assert hashlib.sha256(data).hexdigest()=='49c614a3101a63b3ff12dfbb1a2cf84ccad6757d12b0424556e395f909508473'
rows=[];seen=set()
def mol(s):
    m=Chem.MolFromSmiles(s)
    if not m or not m.GetNumHeavyAtoms() or any(not a.GetAtomicNum() for a in m.GetAtoms()):raise ValueError()
    return Chem.MolToSmiles(m)
for line in data.decode().splitlines():
    try:
        doi,rx=line.strip().split('|')
        if not re.fullmatch(r'10\.\d{4,9}/[A-Za-z0-9._();:/-]+',doi):continue
        r,agents,p=rx.split('>')
        if '.' in p or len(r)>620 or len(p)>310:continue
        p=mol(p)
        if not re.search('[Cc]',p):continue
        ins=sorted(mol(x) for x in r.split('.'))
        if p in ins or len(ins)>5:continue
        a='.'.join(ins)
        if (doi,a,p) in seen:continue
        seen.add((doi,a,p));rows.append([doi,a,p])
    except Exception:continue
Path('build/academic.json').write_text(json.dumps(rows,separators=(',',':')))
print(len(rows),len(set(x[0] for x in rows)),rows[0])
