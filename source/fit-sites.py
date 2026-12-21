# Pairwise logistic loss on observed precursor sets vs the alternative cuts for the same product.
import json,os
os.environ['OPENBLAS_NUM_THREADS']='3'
import numpy as np
from pathlib import Path
X=np.asarray(json.loads(Path('build/diffs.json').read_text()),dtype=np.float64)
w=np.zeros(X.shape[1])
# L2-regularized Newton updates, no use of evaluation documents.
for k in range(10):
    p=1/(1+np.exp(np.clip(X@w,-30,30)))
    grad=-(X.T@p)+12*w
    h=(X.T*(p*(1-p)))@X+12*np.eye(len(w))
    w-=np.linalg.solve(h,grad)
print(X.shape,(X@w>0).mean())
Path('build/weights.json').write_text(json.dumps(w.round(5).tolist(),separators=(',',':')))
