"""Package versioned, browser-local readers; copy no user content or credentials."""
from pathlib import Path
import gzip, json, hashlib
root=Path(__file__).resolve().parents[1]
dist=root/'dist'
vendor=dist/'readers'
modules=root/'build/node_modules'
vendor.mkdir(exist_ok=True)
manifest={}
def put(key,data):
    name='readers/evidence.gz' if key=='patents' else f'readers/{key}.gz'
    (dist/name).write_bytes(gzip.compress(data,9,mtime=0))
    manifest[key]=[name,hashlib.sha256(data).hexdigest()]
for key,name in {
 'print':'tesseract.js/dist/tesseract.min.js',
 'worker':'tesseract.js/dist/worker.min.js',
 'engine':'tesseract.js-core/tesseract-core-lstm.wasm.js',
 'chemistry':'openchemlib/dist/openchemlib-minimal.js',
 'pdf':'pdfjs-dist/build/pdf.min.mjs',
 'pages':'pdfjs-dist/build/pdf.worker.min.mjs',
 'unzip':'fflate/umd/index.js'
}.items():
    data=(modules/name).read_bytes()
    if key=='worker':
        # Tesseract.js 6.0.1 passes binary data instead of a language code to Init.
        old=b't?t:t.data})).join("+"),c="initializing api"'
        assert data.count(old)==1
        data=data.replace(old,old.replace(b't.data',b't.code'))
    put(key,data)
put('chinese',gzip.decompress((modules/'@tesseract.js-data/chi_sim/4.0.0_best_int/chi_sim.traineddata.gz').read_bytes()))
rows=json.loads((root/'build/literature.json').read_text('utf-8'))+json.loads((root/'build/patents.json').read_text('utf-8'))
keys={tuple(row[1:4]):i for i,row in enumerate(rows)}
examples=[[keys[tuple(x[:3])],*x[3:]] for x in json.loads((root/'build/learned.json').read_text('utf-8'))]
assert len(rows)==61927 and len(examples)==7658
weights=json.loads((root/'build/weights.json').read_text('utf-8'))
put('patents',json.dumps(dict(rows=rows,examples=examples,weights=weights),separators=(',',':')).encode())
lic=['ChemAtlas · Browser components\nTesseract.js 6.0.1, tesseract.js-core 6.0.0, Tesseract Simplified Chinese traineddata (tessdata, Apache-2.0), OpenChemLib JS 8.21.0 minimal, PDF.js 4.10.38, fflate 0.8.2.']
lic.append('ChemAtlas modified worker.min.js to use the language code for in-memory initialization.')
lic.append('Academic reaction data adapted from Rik van der Lingen, Reaction SMILES 13K organic chemistry academic literature 2006 - 2026 v2, https://doi.org/10.5281/zenodo.23097616 (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). Structures normalized, agents omitted, deduplicated and filtered, fingerprints added. Patent data derived from Lowe and DeepChem USPTO-50K, https://doi.org/10.6084/m9.figshare.5104873.v1.')
for item in ['tesseract.js/LICENSE.md','tesseract.js-core/LICENSE','openchemlib/LICENSE','pdfjs-dist/LICENSE','fflate/LICENSE']:
    lic.append(item+'\n'+(modules/item).read_text('utf-8'))
for file in (modules/'tesseract.js/dist').glob('*.LICENSE.txt'):
    lic.append(file.name+'\n'+file.read_text('utf-8'))
(vendor/'licenses.txt').write_text('\n\n'.join(lic),encoding='utf-8')
(dist/'reader-map.js').write_text("globalThis.ATLAS_READERS="+json.dumps(manifest,separators=(',',':'))+";\n",encoding='utf-8')
print(sum(f.stat().st_size for f in vendor.iterdir()), 'bytes for local readers')
