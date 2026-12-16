from pathlib import Path
from shutil import copytree, which, ignore_patterns
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib, subprocess
root=Path(__file__).resolve().parent
release=root/'release'
bundler=which('esbuild')
if not bundler:
    raise SystemExit("Add esbuild to PATH before building.")
copytree(root/'public',release,dirs_exist_ok=True,ignore=ignore_patterns('*.js'))
for stem,page in [('app','index.html'),('rooms','party.html')]:
    script='assets/'+stem+'.js'
    temp=release/('assets/'+stem+'-bundle.js')
    subprocess.run([bundler,root/'public'/script,'--bundle','--format=esm','--minify','--target=safari16','--outfile='+str(temp)],check=True)
    name=stem+'-'+hashlib.sha256(temp.read_bytes()).hexdigest()[:12]+'.js'
    for old in (release/'assets').glob(stem+'-????????????.js'):
        old.unlink()
    temp.rename(release/'assets'/name)
    if stem == 'app':
        service=(root/'public/sw.js').read_text()
        service=service.replace('...scripts,',f'"/assets/{name}",').replace('dive-20261216-journal-v1','dive-'+name)
        (release/'sw.js').write_text(service)
    html=release/page
    html.write_text(html.read_text().replace('/'+script,'/assets/'+name))
subprocess.run([bundler,root/'server/worker.js','--bundle','--format=esm','--minify','--outfile='+str(release/'_worker.js')],check=True)
with ZipFile(root/'Krillion-Update.zip','w',ZIP_DEFLATED) as z:
    for f in sorted(release.rglob('*')):
        if f.is_file() and not f.name.startswith('.'):z.write(f,f.relative_to(release))
