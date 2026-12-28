"""Builds cyber-versions.html, the page to pick the fixed Cyber design from: python3 build.py <out.html> [folder of thumbnails]"""
import base64, glob, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
MODULES = os.path.join(HERE, '../../frontend/node_modules')
OUT = os.path.abspath(sys.argv[1])
FONTS = [('Tektur', 700, 'tektur/files/tektur-latin-700-normal'), ('JetBrains Mono', 400, 'jetbrains-mono/files/jetbrains-mono-latin-400-normal'),
         ('JetBrains Mono', 700, 'jetbrains-mono/files/jetbrains-mono-latin-700-normal'), ('VT323', 400, 'vt323/files/vt323-latin-400-normal')]

b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
read = lambda p: open(os.path.join(HERE, p)).read()
js = subprocess.run([f'{MODULES}/.bin/rolldown', '-c', 'rolldown.config.mjs'], cwd=HERE, check=True, capture_output=True, text=True).stdout
fonts = ''.join(f"@font-face{{font-family:'{n}';font-weight:{w};src:url(data:font/woff2;base64,{b64(f'{MODULES}/@fontsource/{p}.woff2')})}}\n" for n, w, p in FONTS)
thumbs = {os.path.basename(p)[:-5]: 'data:image/webp;base64,' + b64(p) for p in glob.glob(f'{sys.argv[2]}/*.webp')} if len(sys.argv) > 2 else {}
page = read('page.html')
for mark, text in (('/*FONTS*/', fonts), ('/*CY*/', read('cy.css')), ('/*THUMBS*/{}', json.dumps(thumbs)), ('/*JS*/', open('/tmp/cyber-versions.js').read().replace('</script', '<\\/script'))):
    assert page.count(mark) == 1, mark
    page = page.replace(mark, text)
open(OUT, 'w').write(page)
print(f'{len(page) / 1e6:.2f} MB')
