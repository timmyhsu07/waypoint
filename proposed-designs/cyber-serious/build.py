"""Builds waypoint-serious.html: python3 build.py <out.html> <node_modules that has @fontsource/b612, b612-mono and michroma>"""
import base64, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
MODULES = os.path.join(HERE, '../../frontend/node_modules')
OUT = os.path.abspath(sys.argv[1])
FONTS = [('B612', 400, 'b612/files/b612-latin-400-normal'), ('B612', 700, 'b612/files/b612-latin-700-normal'),
         ('B612 Mono', 400, 'b612-mono/files/b612-mono-latin-400-normal'), ('B612 Mono', 700, 'b612-mono/files/b612-mono-latin-700-normal'),
         ('Saira Semi Condensed', 700, 'saira-semi-condensed/files/saira-semi-condensed-latin-700-normal'), ('Michroma', 400, 'michroma/files/michroma-latin-400-normal'), ('IBM Plex Mono', 700, 'ibm-plex-mono/files/ibm-plex-mono-latin-700-normal')]

b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
read = lambda p: open(os.path.join(HERE, p)).read()
js = subprocess.run([f'{MODULES}/.bin/rolldown', '-c', 'rolldown.config.mjs'], cwd=HERE, check=True, capture_output=True, text=True).stdout
fonts = ''.join(f"@font-face{{font-family:'{n}';font-weight:{w};src:url(data:font/woff2;base64,{b64(f'{sys.argv[2]}/@fontsource/{p}.woff2')})}}\n" for n, w, p in FONTS)
page = read('page.html')
for mark, text in (('/*FONTS*/', fonts), ('/*CY*/', read('cy.css') + read('looks.css')), ('/*JS*/', open('/tmp/waypoint-serious.js').read().replace('</script', '<\\/script'))):
    assert page.count(mark) == 1, mark
    page = page.replace(mark, text)
open(OUT, 'w').write(page)
print(f'{len(page) / 1e6:.2f} MB')
