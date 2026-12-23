"""Uppdatera CSP, skriptintegritet och offlinepaket inför en ny version."""
import base64
import hashlib
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]

# Integritetsfiltret har en enda källa men måste finnas i tre isolerade miljöer.
shield = (root/'shield.js').read_text()
for name in ['index.html','email.js','mail-worker.js']:
    path = root/name
    text = path.read_text()
    end = '// </shield>\n'
    path.write_text(text[:text.index('// <shield>')]+shield+text[text.index(end)+len(end):])

def digest(data):
    return base64.b64encode(hashlib.sha256(data).digest()).decode()

for name in ['index.html', 'oauth.html']:
    path = root / name
    html = path.read_text()
    if name == 'index.html':
        for tag in ['style', 'script']:
            content = html.split('<'+tag+'>')[1].split('</'+tag+'>')[0]
            html = re.sub(r"("+tag+r"-src [^;]*?'sha256-)[^']+",
                          lambda m: m[1]+digest(content.encode()), html)
    html = re.sub(r'(<script (?:defer )?src="\./([\w.-]+\.js)\?v=[\d.]+" integrity="sha256-)[^"]+',
                  lambda m: m[1]+digest((root/m[2]).read_bytes()), html)
    path.write_text(html)

files = ['index.html','email.js','memory.js','mail-queue.js','mail-worker.js','manifest.webmanifest',
         'icon-192.png','icon-512.png','touch.png']
table = ',\n'.join(f"  '{f}':'{digest((root/f).read_bytes())}'" for f in files)
sw = root / 'sw.js'
sw.write_text(re.sub(r'const hashes=\{.*?\};', 'const hashes={\n'+table+'\n};',
                     sw.read_text(), flags=re.S))
