"""Build small reviewable model metadata. Requires RDKit and qrcode."""
import json,subprocess,base64,io
from pathlib import Path
import qrcode
from rdkit import Chem,rdBase
from rdkit.Chem import rdMolDescriptors
d=Path(__file__).resolve().parents[1]/'dist'
def load(path):
 return json.loads(path.read_text('utf8').split('=',1)[1].strip().rstrip(';'))
cards=json.loads((d.parent/'source/lab-cards.json').read_text('utf8'))
rows=json.loads(subprocess.check_output(['node','-e',"require('./data');console.log(JSON.stringify(COMPOUNDS))"],cwd=d))
pt=Chem.GetPeriodicTable()
out=dict(ghs=json.loads((d.parent/'source/ghs.json').read_text('utf8')),radii={s:pt.GetRvdw(s) for s in 'C O H N Cl Br S F I B Si P'.split()},rdkit=rdBase.rdkitVersion,models={},qr={})
for r in rows:
 key=r['id']
 if cards.get(r['cas'],{}).get('sds'):
  qr=qrcode.QRCode(box_size=4,border=4)
  qr.add_data('https://chematlas-cn.deed.page/?view=research#m/'+key)
  qr.make()
  f=io.BytesIO()
  qr.make_image().save(f,format='PNG')
  out['qr'][key]=base64.b64encode(f.getvalue()).decode()
 if not r.get('smiles') or '.' in r['smiles']:continue
 m=Chem.MolFromSmiles(r['smiles'])
 if not m:continue
 Chem.AssignStereochemistry(m,force=True,cleanIt=True)
 stereo=[str(i+1)+' '+label for i,label in Chem.FindMolChiralCenters(m,includeUnassigned=False)]
 stereo += [str(b.GetBeginAtomIdx()+1)+'–'+str(b.GetEndAtomIdx()+1)+' '+str(b.GetStereo())[-1] for b in m.GetBonds() if b.GetStereo() in (Chem.BondStereo.STEREOE,Chem.BondStereo.STEREOZ)]
 Chem.Kekulize(m,clearAromaticFlags=True)
 # Nominal mass distribution of the intact neutral molecule. Omit atoms without abundance data.
 distribution={0:1}
 for a in Chem.AddHs(m).GetAtoms():
  z=a.GetAtomicNum()
  isotopes={i:pt.GetAbundanceForIsotope(z,i)/100 for i in range(1,260) if pt.GetAbundanceForIsotope(z,i)>0}
  acc={}
  for i,f in distribution.items():
   for j,g in isotopes.items():acc[i+j]=acc.get(i+j,0)+f*g
  distribution={k:v for k,v in acc.items() if v>1e-10}
 out['models'][key]=dict(atoms=[a.GetSymbol() for a in m.GetAtoms()],edges=[[b.GetBeginAtomIdx(),b.GetEndAtomIdx(),int(b.GetBondTypeAsDouble())] for b in m.GetBonds()],stereo=stereo,ms=[[k,round(v*100/max(distribution.values()),3)] for k,v in sorted(distribution.items()) if v>0.00001])
(d/'atlas2-data.js').write_text('globalThis.AtlasExtra='+json.dumps(out,separators=(',',':'))+';\n',encoding='utf8')
