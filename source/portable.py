"""Bundle the static site as a single portable HTML file, without a local server."""
from pathlib import Path
import base64
import re
import sys
import json

dist = Path(__file__).resolve().parents[1] / 'dist'
def uri(name, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode((dist/name).read_bytes()).decode('ascii')

def script(match):
    code = (dist/match.group(1)).read_text(encoding='utf-8')
    assert '</script' not in code.lower()
    return '<script>\n'+code+'\n</script>'

html = (dist/'index.html').read_text(encoding='utf-8')
html = re.sub(r'\s*<link rel="preload"[^>]+>', '',html)
html = html.replace('assets/logo.svg',uri('assets/logo.svg','image/svg+xml'))
css=(dist/'style.css').read_text(encoding='utf-8').replace('assets/hero.webp',uri('assets/hero.webp','image/webp'))
html=html.replace('<link rel="stylesheet" href="style.css">','<style>\n'+css+'\n</style>')
html=re.sub(r'<link rel="manifest"[^>]*>','',html)
scripts=[]
def collect(match):
    if match[1]=='desk.js':
        manifest=json.loads((dist/'reader-map.js').read_text().split('=',1)[1].strip().rstrip(';'))
        data={k:base64.b64encode((dist/v[0]).read_bytes()).decode('ascii') for k,v in manifest.items()}
        scripts.append('<script>globalThis.ATLAS_LOCAL='+json.dumps(data)+'</script>')
        scripts.append('<script type="text/plain">'+(dist/'readers/licenses.txt').read_text('utf-8').replace('</script','<\\/script')+'</script>')
        for name in ['study','synthesis','vision-index','vision','retro','retro-ui','optical']:
            scripts.append(script(re.match(r'(.+)',name+'.js')))
    scripts.append(script(match))
    return ''
html = re.sub(r'<script defer src="([\w-]+\.js)"></script>',collect,html)
html = html.replace('</body>','\n'.join(scripts)+'\n</body>')
out = Path(sys.argv[1]) if len(sys.argv)>1 else dist.parent/'outputs'/'分子图鉴.html'
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(html,encoding='utf-8')
print(out, out.stat().st_size, 'bytes')
