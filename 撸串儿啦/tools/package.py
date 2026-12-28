"""Pack explicit project trees, then read back every entry and check its bytes."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256
import json
import re
root = Path(__file__).resolve().parents[1]
out = root / 'release'
out.mkdir(exist_ok=True)
version = json.loads((root/'package.json').read_text())['version']
def entries(folder):
    for p in sorted(folder.rglob('*')):
        if p.is_file() and not p.is_symlink() and p.name not in {'.DS_Store','project.private.config.json'} and not p.name.startswith('._') and 'node_modules' not in p.parts:
            yield p
hashes = []
def payload(src):
    # The local IDE can assign a test identity even with touristappid in config.js.
    # Only the archived copy is sanitized. Never mutate the user's running project.
    data = src.read_bytes()
    if src.name == 'project.config.json':
        project = json.loads(data)
        project['appid'] = 'touristappid'
        return (json.dumps(project, ensure_ascii=False, indent=2) + chr(10)).encode('utf-8')
    if src.name == 'config.js':
        data = re.sub(rb'wx[a-z0-9]{16}', b'touristappid', data, flags=re.I)
        data = re.sub(rb'adunit-[a-zA-Z0-9_-]+', b'', data)
    return data
def archive(name, files):
    dst = out / ('luchuan-' + name + '-' + version + '.zip')
    with ZipFile(dst, 'w', ZIP_DEFLATED, compresslevel=8) as z:
        for label, src in files.items():
            z.writestr(label, payload(src))
    with ZipFile(dst) as z:
        assert z.testzip() is None
        assert set(z.namelist()) == set(files)
        for label, src in files.items():
            assert z.read(label) == payload(src), label
            if src.name == 'project.config.json':
                assert json.loads(z.read(label))['appid'] == 'touristappid'
        if name in ('miniprogram','minigame'):
            assert 'project.config.json' in z.namelist()
            assert ('app.json' if name=='miniprogram' else 'game.json') in z.namelist()
    hashes.append(sha256(dst.read_bytes()).hexdigest() + '  ' + dst.name)
    print(dst.name, len(files), dst.stat().st_size)
for key in ['miniprogram','minigame']:
    folder=root/'project'/key
    archive(key,{p.relative_to(folder).as_posix():p for p in entries(folder)})
files = {}
for key in ['src','tools','platforms','web','assets','art','project','tests','docs','preview']:
    for p in entries(root/key):
        files['撸串儿啦/'+p.relative_to(root).as_posix()]=p
for name in ['.gitignore','README.md','package.json','package-lock.json','config.js']:
    files['撸串儿啦/'+name]=root/name
archive('source',files)
(out/'SHA256SUMS').write_text(chr(10).join(hashes)+chr(10))
