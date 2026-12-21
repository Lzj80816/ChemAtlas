from pathlib import Path
import sys,json,random
sys.path.insert(0,'build/lib')
from rdkit import Chem
from rdkit.Chem import Draw
import cv2,numpy as np
rng=random.Random(114539 if '--blind' in sys.argv else 71209 if '--final' in sys.argv else 42317)
root=Path('checks/screens/optical');cases=[]
seen={Chem.MolToSmiles(Chem.MolFromSmiles(s)) for _,s in json.loads((root/'list.json').read_text())}
rows=json.loads(Path('build/patents.json').read_text());rng.shuffle(rows)
if '--final' in sys.argv or '--blind' in sys.argv:
 seen.update(Chem.MolToSmiles(Chem.MolFromSmiles(s)) for _,s in json.loads((root/'holdout.json').read_text()))
if '--blind' in sys.argv:
 seen.update(Chem.MolToSmiles(Chem.MolFromSmiles(s)) for _,s in json.loads((root/'extra.json').read_text()))
for _,_,_,s,_ in rows:
 if any(c in s for c in '@\\/[]#') or len(s)>32:continue
 m=Chem.MolFromSmiles(s)
 if not m or not 8<=m.GetNumHeavyAtoms()<=19 or any(a.GetAtomicNum() not in (6,7,8,9,16,17,35) for a in m.GetAtoms()):continue
 if Chem.MolToSmiles(m) in seen:continue
 seen.add(Chem.MolToSmiles(m))
 i=len(cases)
 d=Draw.MolDraw2DCairo(540,370);opt=d.drawOptions();opt.rotate=rng.choice([0,5,11,15,28,345]);opt.bondLineWidth=rng.uniform(1.7,3.8)
 if i%2:opt.useBWAtomPalette()
 d.DrawMolecule(m);d.FinishDrawing()
 im=cv2.imdecode(np.frombuffer(d.GetDrawingText(),np.uint8),1)
 name=('blind' if '--blind' in sys.argv else 'extra' if '--final' in sys.argv else 'test')+f'{i:03}.jpg';(root/name).write_bytes(cv2.imencode('.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,90])[1].tobytes());cases.append([name,s])
 if len(cases)>=120:break
(root/('blind-list.json' if '--blind' in sys.argv else 'extra.json' if '--final' in sys.argv else 'holdout.json')).write_text(json.dumps(cases))
