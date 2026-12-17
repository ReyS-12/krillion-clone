from pathlib import Path
from base64 import b64encode
import re
import subprocess

root = Path("public")
def embed(path, mime):
    return "data:" + mime + ";base64," + b64encode((root/path).read_bytes()).decode()

page = (root/"index.html").read_text()
page = re.sub(r'  <link rel="(?:canonical|preload|manifest|stylesheet)"[^>]+>\n', '', page)
page = page.replace('<script type="module" src="/assets/app.js"></script>', '')
css = (root/'assets'/'ocean.css').read_text() + '\n' + (root/'assets'/'multiplayer.css').read_text()
for font in (root/"assets/fonts").glob("*.woff2"):
    css = css.replace('/assets/fonts/'+font.name,embed('assets/fonts/'+font.name,'font/woff2'))
css = css.replace('/horizon.svg',embed('horizon.svg','image/svg+xml'))
page = page.replace('class="horizon"', 'class="horizon" data-src="'+embed('horizon.svg','image/svg+xml')+'"',1)
page = page.replace('</head>', '<style>'+css+'</style></head>')
for asset in ("puffer.svg","sub.svg","favicon.svg"):
    page = page.replace('/'+asset,embed(asset,'image/svg+xml'))
script = subprocess.check_output(['esbuild','public/assets/app.js','--bundle','--minify','--target=es2020','--define:location.protocol="file:"']).decode()
licenses = [root/'data-licenses.txt', *sorted((root/'assets/fonts').glob('*.txt'))]
notes = '\n'.join(f.read_text() for f in licenses).replace('--','- -')
page = page.replace('</body>','<!--'+notes+'-->\n<script>'+script.replace('</script','<\\/script')+'</script></body>')
Path('index.html').write_text(page)
