"""Make the offline bundle, five standalone projects, and one editable archive."""
import hashlib
import json
import os
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root=Path(__file__).resolve().parents[1]
os.chdir(root)
out=root/'release'
out.mkdir(exist_ok=True)
one=out/'独立游戏包'
one.mkdir(exist_ok=True)
data=json.loads(Path('docs/captures.json').read_text(encoding='utf8'))
version=json.loads(Path('package.json').read_text())['version']
names={v['id']:v['title'] for v in data}
assert len(names)==5
report=json.loads(Path('docs/validation.json').read_text(encoding='utf8'))
assert report['campaign']['complete']==150 and report['campaign']['stars']==450
index=[]
def payload(p):
    if isinstance(p,bytes):
        return p
    b=p.read_bytes()
    if p.name=='project.config.json':
        q=json.loads(b)
        q['appid']='touristappid'
        b=(json.dumps(q,ensure_ascii=False,indent=2)+'\n').encode()
    return b
def files(base):
    return sorted(p for p in base.rglob('*') if p.is_file() and not p.is_symlink() and
        not any(x.startswith('.') or x=='node_modules' for x in p.relative_to(base).parts)
        and p.name!='project.private.config.json')
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def archive(dest,items):
    with ZipFile(dest,'w',ZIP_DEFLATED,compresslevel=6) as z:
        for k,p in sorted(items.items()):
            z.writestr(k,payload(p))
    with ZipFile(dest,'r') as z:
        assert z.testzip() is None
        assert set(z.namelist())==set(items)
        for k,p in items.items():
            b=z.read(k)
            assert b==payload(p)
            assert '..' not in Path(k).parts and not Path(k).is_absolute()
            assert 'project.private.config.json' not in k and 'node_modules/' not in k
            if k.endswith('project.config.json'):
                assert json.loads(b)['appid']=='touristappid'
            if k.endswith(('.json','.html','.js','.md','.cjs')):
                assert not re.search(rb'wx[0-9a-f]{16}(?![0-9a-f])',b)
    log={'file':str(dest.relative_to(root)), 'bytes':dest.stat().st_size,'entries':len(items),'sha256':digest(dest)}
    index.append(log)
    print(log['file'],len(items),log['bytes'],flush=True)
for key,title in names.items():
    book={}
    for kind in ['miniprogram','minigame']:
        home=Path('project')/key/kind
        for p in files(home):
            book[title+'/'+kind+'/'+p.relative_to(home).as_posix()]=p
    book[title+'/'+title+'.html']=Path('site')/(key+'.html')
    book[title+'/游戏图标.jpg']=Path('assets')/key/'icon.jpg'
    book[title+'/封面.jpg']=Path('assets')/key/'home.jpg'
    book[title+'/实玩.mp4']=out/'玩法实录'/(title+'.mp4')
    instructions='《'+title+'》  '+version+'\n\n网页试玩请直接打开 '+title+'.html。包含 30 关及独立挑战模式。\n导入微信开发者工具时，小程序选 miniprogram，小游戏选 minigame，分别选择对应的项目类型和自己的 AppID 或可用测试号。\n工程已内置素材和代码，无需在工具内额外安装依赖。仅使用本机存档，未设置正式账号、广告、付费或发布。\n\n封面及角色由内置 ImageGen 生成，游戏和音乐由代码实现。实玩.mp4 是游戏画布的操作重放。\n'
    book[title+'/打开说明.txt']=instructions.encode('utf8')
    archive(one/(title+'.zip'),book)
bundle={}
for folder in ['art','assets','docs','project','src','site','tests','tools','web']:
    for p in files(Path(folder)):
        bundle['五味游乐场/'+p.as_posix()]=p
for name in ['package.json','package-lock.json','README.md','.gitignore','release/五味游乐场.html','release/五味游乐场-实玩合集.mp4']:
    bundle['五味游乐场/'+name]=Path(name)
for p in files(out/'玩法实录'):
    bundle['五味游乐场/'+p.relative_to(root).as_posix()]=p
archive(out/'五味游乐场-完整工程.zip',bundle)
(out/'清单.json').write_text(json.dumps(index,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
check=[out/'五味游乐场.html',out/'五味游乐场-实玩合集.mp4',*files(out/'玩法实录'),*files(one),out/'五味游乐场-完整工程.zip',out/'清单.json']
(out/'SHA256SUMS').write_text(''.join(digest(f)+'  '+f.relative_to(out).as_posix()+'\n' for f in check),encoding='utf8')
