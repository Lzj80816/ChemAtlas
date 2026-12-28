"""Export generated flat-colour social cards as indexed PNGs."""
from pathlib import Path
from PIL import Image
for p in Path('social').glob('*.png'):
    with Image.open(p) as page:
        if page.mode=='P':continue
        png=page.convert('RGB').quantize(24,dither=Image.Dither.NONE)
    png.save(p,optimize=True,bits=8)
