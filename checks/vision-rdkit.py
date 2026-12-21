"""Default SVG drawings for independent style tests and supplemental templates."""
import base64,json,sys
from urllib.parse import quote
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'build/lib'))
from rdkit import Chem
from rdkit.Chem import Draw
rows=json.loads((root/'dist/data.js').read_text('utf-8').split('globalThis.COMPOUNDS=')[1].split(';\n')[0])
names=set('ethyl-acetate aspirin acetophenone ethanol caffeine anisole phenol benzoic-acid toluene chlorobenzene acetone aniline benzaldehyde acetic-acid pentane cyclohexane benzyl-alcohol ethylbenzene benzophenone acetyl-chloride'.split())
items={}
for row in rows:
    key=row['id']
    if '--build' not in sys.argv and key not in names:continue
    mol=Chem.MolFromSmiles(row['smiles'])
    if '--alternate' in sys.argv:
        if mol.GetNumHeavyAtoms()<2:continue
        # Reverse atom numbering to cover a second common orientation.
        rev=Chem.RenumberAtoms(mol,list(reversed(range(mol.GetNumAtoms()))))
        for suffix,m in [('orig',mol),('rev',rev)]:
            drawer=Draw.MolDraw2DCairo(300,300)
            drawer.DrawMolecule(m)
            drawer.FinishDrawing()
            items[key+'|'+suffix]='data:image/png;base64,'+base64.b64encode(drawer.GetDrawingText()).decode('ascii')
    elif '--build' in sys.argv:
        if mol.GetNumHeavyAtoms()<2:continue
        drawer=Draw.MolDraw2DSVG(300,300)
        drawer.DrawMolecule(mol)
        drawer.FinishDrawing()
        items[key]='data:image/svg+xml;charset=utf-8,'+quote(drawer.GetDrawingText())
    else:
        # Test default raster output at an independent size, not our SVGs.
        drawer=Draw.MolDraw2DCairo(240,240)
        drawer.DrawMolecule(mol)
        drawer.FinishDrawing()
        items[key]='data:image/png;base64,'+base64.b64encode(drawer.GetDrawingText()).decode('ascii')
print(json.dumps(items))
