"""Kontrollera projektminne och statiskt paket lokalt utan nätverk."""
import base64
import hashlib
from pathlib import Path
import re
from urllib.parse import urlparse

root = Path(__file__).resolve().parents[1]
def read(name):
    return (root/name).read_text()

memory = 'AGENTS OVERLAMNING PROJEKTMEMORY CHANGELOG ROADMAP TESTRESULTAT KANDA-PROBLEM BESLUT'.split()
for name in memory:
    path = name+'.md'
    assert len(read(path)) > 240
    if name != 'AGENTS':
        assert path in read('AGENTS.md')
for path in root.glob('*.md'):
    for link in re.findall(r'\]\(([^)]+)\)',path.read_text()):
        u = urlparse(link)
        if not u.scheme and u.path:
            assert (root/u.path).exists(),(path.name,u.path)
for heading in ['Innan utveckling','Under utveckling','Efter utveckling']:
    assert heading in read('AGENTS.md')
assert 'AGENTS.md' in read('OVERLAMNING.md')
assert 'PROJEKTMEMORY.md' in read('OVERLAMNING.md')

def digest(file):
    return base64.b64encode(hashlib.sha256((root/file).read_bytes()).digest()).decode()

sw = read('sw.js')
version = re.search(r"const version='([\d.]+)'",sw)[1]
for name in ['index.html','email.js','mail-worker.js','mail-queue.js','oauth.html','oauth.js']:
    assert version in read(name),name
for name,count in [('index.html',3),('oauth.html',1)]:
    scripts = re.findall(r'src="\./([a-z-]+\.js)\?v=([\d.]+)" integrity="sha256-([^"]+)"',read(name))
    assert len(scripts)==count
    for script,release,expected in scripts:
        assert release==version and expected==digest(script),script
assets = dict(re.findall(r"'([\w.-]+)':'([A-Za-z0-9+/]{43}=)'",sw))
assert set(assets)==set('index.html memory.js email.js mail-worker.js mail-queue.js manifest.webmanifest icon-192.png icon-512.png touch.png'.split())
for name,expected in assets.items():
    assert digest(name)==expected,name
assert "connect-src 'none'" in read('index.html')
for file in ['email.js','mail-worker.js']:
    for api in ['localStorage','sessionStorage','indexedDB','innerHTML','eval(','document.write(','sendBeacon']:
        assert api not in read(file),file
# Leveranshygien: inga byggrester, paket, säkerhetskopior eller hemligheter i Git-trädet.
import subprocess
if (root/'.git').exists():
    tracked = subprocess.check_output(['git','ls-files'],cwd=root,text=True).split('\n')
    waste = [f for f in tracked if re.search(r'__pycache__|\.(?:pyc|pyo|whl|zip|bundle|sfm|log|tmp|orig|rej|swp)$|(?:^|/)\.(?:env|DS_Store)',f)]
    assert not waste,waste
shield = lambda name: read(name).split('// <shield>')[1].split('// </shield>')[0]
assert all(shield(n)==shield('shield.js') for n in ['index.html','email.js','mail-worker.js'])
print('Projektminne, lokala länkar, version, skriptintegritet och offlinepaket OK')
