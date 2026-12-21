"""Build the self-contained molecule data for ChemAtlas. Run from the project directory."""
from pathlib import Path
import math, json, re, sys, collections
import numpy as np
root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root / 'build/lib'))
from rdkit import Chem, rdBase
from rdkit.Chem import AllChem, rdDepictor, rdMolDescriptors
from rdkit.Chem.Draw import rdMolDraw2D
from xml.etree import ElementTree as ET

def read(name):
    return json.loads((root / 'source' / (name+'.json')).read_text(encoding="utf-8-sig"))
def js(data):
    return json.dumps(data,ensure_ascii=False,separators=(',',':'))
def validate(m, row):
    atoms = collections.Counter(a.GetSymbol() for a in Chem.AddHs(m).GetAtoms())
    if Chem.GetFormalCharge(m): raise ValueError(f"{row['id']} charge")
    cas=row["cas"]
    if cas:
        digits = cas.replace('-','')
        assert re.fullmatch(r'\d{2,7}-\d\d-\d',cas) and sum(i*int(n) for i,n in enumerate(digits[-2::-1],1))%10==int(digits[-1]),cas
    return atoms

def ionic_parts(row,full):
    """Keep distinct components separate and use coefficients for repeats."""
    cursor=7
    content=[]
    components=collections.Counter(row['smiles'].split('.'))
    parts=[]
    for frag,count in components.items():
        w,h,svg=depiction(Chem.MolFromSmiles(frag),row,full,fragment=True)
        parts.append((frag,count,w,h,svg))
    height=max(h for _,_,_,h,_ in parts)+14
    for i,(frag,count,w,h,svg) in enumerate(parts):
        if i:
            cursor+=21
        if frag=='O':
            content.append(f'<circle cx="{cursor}" cy="{height/2}" r="2.8" fill="#16223a"/>')
            cursor+=15
        if count>1:
            content.append(f'<text x="{cursor}" y="{height/2+10}" font-family="Arial,sans-serif" font-size="29" fill="#16223a">{count}</text>')
            cursor+=len(str(count))*17+2
        content.append(f'<g transform="translate({cursor+4} {(height-h)/2+4})">{svg}</g>')
        cursor+=w
    return [cursor+15,height+8,''.join(content)]

def depiction(molecule, row, full=False, fragment=False):
    if '.' in row['smiles'] and not fragment:
        return ionic_parts(row,full)
    mol=Chem.Mol(molecule)
    if full or (mol.GetNumHeavyAtoms()<2 and "." not in row["smiles"]):
        mol=Chem.AddHs(mol)
    rdDepictor.Compute2DCoords(mol)
    if row["id"]=="caffeine" and not full:
        # Put the shared ring edge on the vertical and the imidazole ring on the right.
        conf=mol.GetConformer()
        rings=sorted(mol.GetRingInfo().AtomRings(),key=len)
        coords=conf.GetPositions()[:,:2]
        vector=coords[list(rings[0])].mean(axis=0)-coords[list(rings[1])].mean(axis=0)
        x,y=vector/np.linalg.norm(vector)
        coords=coords@np.array([[x,y],[y,-x]])
        for i,(a,b) in enumerate(coords): conf.SetAtomPosition(i,(a,b,0))
    draw=rdMolDraw2D.MolDraw2DSVG(-1,-1)
    o=draw.drawOptions()
    o.clearBackground=False
    o.includeRadicals=not fragment
    o.padding=0.045
    o.scalingFactor=48
    o.fixedFontSize=30
    o.bondLineWidth=3.0
    o.multipleBondOffset=0.14
    o.explicitMethyl=True
    o.singleColourBonds=True
    o.additionalAtomLabelPadding=0.055
    o.updateAtomPalette({-1:(.09,.14,.23),1:(.14,.20,.3),6:(.09,.14,.23),7:(.12,.33,.92),
        8:(.93,.19,.19),9:(.05,.56,.29),15:(.83,.41,.05),16:(.74,.51,.02),17:(.05,.56,.29),35:(.61,.21,.08),53:(.51,.18,.75)})
    if full:
        for a in mol.GetAtoms():
            if a.GetSymbol()=='C' and not a.GetFormalCharge(): o.atomLabels[a.GetIdx()]='C'
    rdMolDraw2D.PrepareAndDrawMolecule(draw,mol)
    draw.FinishDrawing()
    el=ET.fromstring(draw.GetDrawingText())
    w,h=map(int,el.get('viewBox').split()[2:])
    lines=[]; shapes=[]
    for path in el:
        if not path.tag.endswith('path'): raise ValueError(path.tag)
        d=re.sub(r'\s+',' ',path.get("d").strip())
        style=dict(a.split(':',1) for a in path.get('style','').split(';') if ':' in a)
        fill=path.get('fill',style.get("fill",'none'))
        if fill=='none' and style.get('stroke-width')=='3.0px':
            lines.append(d)
        elif fill=='none':
            shapes.append(f'<path d="{d}" stroke="#16223a" stroke-width="{style.get("stroke-width","1")}" fill="none"/>')
        else:
            c=fill if fill not in ['#000000','#16233A','#16233B'] else '#16223a'
            shapes.append(f'<path d="{d}" fill="{c}"/>')
    if lines:
        shapes.insert(0,f'<path d="{" ".join(lines)}" stroke="#16223a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>')
    svg=''.join(shapes)
    return [w+8,h+8,svg]

def model(mol,row):
    if '.' in row['smiles']: return None
    m=Chem.AddHs(mol)
    p=AllChem.ETKDGv3()
    p.randomSeed=2026
    p.maxIterations=150
    # Some hypervalent compounds and radicals do not have a reliable force field.
    if row['formula'] in ('PCl5','SF6','NO2','SO2','N2O','O3','H2O'):
        form=row['formula']
        if form in ('PCl5','SF6'):
            central=next(a.GetIdx() for a in m.GetAtoms() if a.GetSymbol() in ('P','S'))
            n=m.GetNumAtoms()-3
            xyz=[[math.cos(math.tau*i/n),math.sin(math.tau*i/n),0] for i in range(n)]+[[0,0,1.04],[0,0,-1.04]]
            xyz.insert(central,[0,0,0])
            xyz=np.array(xyz)*(2.02 if n==3 else 1.56)
        else:
            alpha={'NO2':134.3,'SO2':119.5,'O3':116.8,'H2O':104.5,'N2O':180}[form]*math.pi/360
            r={'NO2':1.2,'SO2':1.43,'O3':1.28,'H2O':0.96,'N2O':1.16}[form]
            xyz=[[-math.sin(alpha),math.cos(alpha),0],[math.sin(alpha),math.cos(alpha),0]]
            xyz.insert(next(a.GetIdx() for a in m.GetAtoms() if a.GetDegree()==2),[0,0,0])
            xyz=np.array(xyz)*r
    else:
        if AllChem.EmbedMolecule(m,p)<0: return None
        if AllChem.MMFFHasAllMoleculeParams(m): AllChem.MMFFOptimizeMolecule(m,maxIters=400)
        elif AllChem.UFFHasAllMoleculeParams(m): AllChem.UFFOptimizeMolecule(m,maxIters=400)
        xyz=m.GetConformer().GetPositions()
    xyz=xyz-xyz.mean(axis=0)
    _,_,v=np.linalg.svd(xyz,full_matrices=True)
    if np.linalg.det(v)<0: v[-1]*=-1
    xyz=xyz@v.T
    Chem.Kekulize(m)
    atoms=[[a.GetSymbol(),*np.round(xyz[a.GetIdx()],3)] for a in m.GetAtoms()]
    bonds=[[b.GetBeginAtomIdx(),b.GetEndAtomIdx(),int(b.GetBondTypeAsDouble())] for b in m.GetBonds()]
    return [atoms,bonds]

def reaction_lessons(data,counts):
    # Generate aromatic substitution products from known starting structures.
    # Match the generated regioisomers to curated compound records by connectivity.
    by_name={r['zh']:r for r in data}
    def mol(name): return Chem.MolFromSmiles(by_name[name]['smiles'])
    by_graph={Chem.MolToSmiles(mol(name)):name for name in by_name}
    fc=read('friedel')
    fc['cases']=[]
    rules={
        False:AllChem.ReactionFromSmarts('[cH:1].[C:2](=[O:3])Cl>>[c:1][C:2]=[O:3]'),
        True:AllChem.ReactionFromSmarts('[cH:1].[C:2](=[O:3])OC(=O)C>>[c:1][C:2]=[O:3]')
    }
    for arene,agents in fc.pop('aromatics').items():
        ar=mol(arene)
        anchor=next((x.GetIdx() for x in ar.GetAtoms() if x.GetIsAromatic() and x.GetDegree()==3),None)
        for agent in agents:
            anhydride=agent=='乙酸酐'
            products={}
            for (p,) in rules[anhydride].RunReactants((ar,mol(agent))):
                attacked=p.GetAtomWithIdx(0).GetIntProp('react_atom_idx')
                distance=len(Chem.GetShortestPath(ar,anchor,attacked))-1 if anchor is not None else 0
                if distance not in (0,1,3): continue
                Chem.SanitizeMol(p)
                products[distance]=by_graph[Chem.MolToSmiles(p)]
            principal=products[0 if anchor is None else 3]
            row=[arene,agent,principal,'乙酸' if anhydride else '氯化氢']
            if anchor is not None: row.append(products[1])
            fc['cases'].append(row)
    lessons=[fc,*read('lessons')]
    def total(*names):
        return sum((counts[by_name[n]['id']] for n in names if n),collections.Counter())
    for lesson in lessons:
        for a,b,p,q,*others in lesson['cases']:
            for product in [p,*others]:
                assert total(a,b)==total(product,q),(a,b,product,q)
    (root/'dist'/'lessons.js').write_text('globalThis.LESSONS='+js(lessons)+';\n',encoding='utf-8')
    print(len(lessons),'lessons,',sum(len(l['cases']) for l in lessons),'reactions')

def build():
    elements=read('elements')
    data=[]; drawings={}; checks={}
    for source in ['organic','inorganic']:
        for row in read(source):
            name=row["id"]=re.sub("[^a-z0-9-]+","-",row["id"].lower()).strip("-")
            assert name not in drawings and re.fullmatch(r'[a-z0-9_-]+',name),name
            mol=Chem.MolFromSmiles(row["smiles"])
            assert mol,name
            checks[name]=validate(mol,row)
            row['kind']='有机物' if source=='organic' else '无机物'
            base=depiction(mol,row)
            full=depiction(mol,row,True)
            spatial=model(mol,row)
            if spatial is None and '.' not in row['smiles']: print('No 3D',name)
            drawings[name]=[base,full if base!=full else None,spatial]
            data.append(row)
    reaction_lessons(data,checks)
    (root/'build').mkdir(exist_ok=True)
    (root/'build'/'counts.json').write_text(js(checks),encoding='utf-8')
    (root/'dist'/'data.js').write_text(f'// RDKit {rdBase.rdkitVersion}\nglobalThis.ELEMENTS={js(elements)};\nglobalThis.COMPOUNDS={js(data)};\nglobalThis.STRUCTURES={js(drawings)};\n',encoding='utf-8')
    print(len(data),'records,',sum(bool(d[2]) for d in drawings.values()),'conformers')
if __name__=='__main__': build()


