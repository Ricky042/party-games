# A page to pick each card's picture from its generated versions: every card's versions side by side, with its name,
# set group and text; tap one to pick it. Picks are kept in the browser (localStorage) and "Copy picks" gives the
# lines make-webp.py takes (`rwBatman=2 ...`), to save as tools/dc-art/picks-rw.txt. Not committed (it's in
# "Claude outputs/").
#   A:\ComfyUI\python_embeded\python.exe tools\dc-art\picker.py            the Rework's cards
#   A:\ComfyUI\python_embeded\python.exe tools\dc-art\picker.py --set=or   DC Origins' cards (picks-or.txt)
import glob, html, json, os, re, sys
from PIL import Image

SET = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--set=')), 'rw')

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT_DIR = os.environ.get('COMFY_OUT', r'A:\ComfyUI\ComfyUI\output\dc')
DEST = os.path.join(ROOT, 'Claude outputs', 'dc-rework-art' if SET == 'rw' else 'dc-origins-art')
THUMBS = os.path.join(DEST, 'thumbs')
os.makedirs(THUMBS, exist_ok=True)

with open(os.path.join(ROOT, 'tools', 'dc-art', f'prompts-{SET}.json'), encoding='utf-8') as f:
    prompts = json.load(f)['cards']
with open(os.path.join(ROOT, 'docs', 'data', 'rework' if SET == 'rw' else 'origins', 'cards.json'), encoding='utf-8') as f:
    data = json.load(f)

# every card's name, group and text, backs under their fronts
cards = []
def add(c, group):
    src = c['source'] if isinstance(c['source'], str) else ' / '.join(c['source'])
    cards.append({'id': c['id'], 'name': c['name'], 'group': group, 'line': f"{src} · {c.get('subtype', '')}", 'text': c['text']})
    if 'back' in c:
        b = c['back']
        bsrc = b['source'] if isinstance(b['source'], str) else ' / '.join(b['source'])
        cards.append({'id': b['id'], 'name': b['name'], 'group': group, 'line': f"{bsrc} · {b['subtype']} · back of {c['name']}", 'text': b['text']})
def add_or(c, group):
    t = c.get('type')
    t = ' / '.join(t) if isinstance(t, list) else (t or 'Super Hero')
    text = c.get('text') or '\n'.join(x for x in (c.get('ability'), c.get('scoring')) if x)
    cards.append({'id': c['id'], 'name': c['name'], 'group': group, 'line': f"{t} · {c.get('archetype', '')}", 'text': text})
if SET == 'rw':
    for c in data['mainDeck']:
        s = c['source'] if isinstance(c['source'], str) else 'Bridges'
        add(c, s)
    for c in data['backstories']:
        add(c, 'Backstories')
    for c in data['superVillains']:
        add(c, 'Super-Villains')
else:
    for c in data['heroes']:
        add_or(c, 'Super Heroes')
    for c in data['mainDeck']:
        add_or(c, c['archetype'])
    for c in [data['unknownOrigin']] + data['origins']:
        add_or(c, 'Unknown Origin and the Origins')
    for c in data['stacks']:
        add_or(c, 'The four stacks')
    for c in data['superVillains']:
        add_or(c, 'Super-Villains')
TITLE = 'DC Rework' if SET == 'rw' else 'DC Origins'

total = 0
for c in cards:
    files = sorted(f for f in glob.glob(os.path.join(OUT_DIR, f"{c['id']}_*.png")) if re.fullmatch(rf"{re.escape(c['id'])}_\d+_\.png", os.path.basename(f)))
    c['versions'] = []
    for f in files:
        n = int(os.path.basename(f).rsplit('_', 2)[1])
        thumb = os.path.join(THUMBS, f"{c['id']}_{n}.jpg")
        if not os.path.exists(thumb) or os.path.getmtime(thumb) < os.path.getmtime(f):
            Image.open(f).convert('RGB').resize((384, 384), Image.LANCZOS).save(thumb, 'JPEG', quality=82)
        c['versions'].append(n)
        total += 1
    c['prompt'] = prompts.get(c['id'], '')

missing = [c['id'] for c in cards if not c['versions']]
page = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>'''+TITLE+''': pick the art</title>
<style>
body{margin:0;font:15px/1.35 system-ui,sans-serif;background:#efe3c8;color:#2b2119}
header{position:sticky;top:0;z-index:2;background:#2b2119;color:#f6eedb;padding:10px 14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
header b{font-size:17px;flex:1;min-width:180px}button{font:inherit;font-weight:700;border:2px solid #2b2119;border-radius:8px;padding:6px 12px;background:#f4cd4b;cursor:pointer}
h2{margin:22px 14px 6px;font-size:20px}main{padding-bottom:40px}
.card{margin:8px 14px;padding:10px;background:#f6eedb;border:2px solid #2b2119;border-radius:10px}
.card.done{border-color:#3a7d2c;box-shadow:inset 0 0 0 2px #3a7d2c}.name{font-weight:800;font-size:17px}.line{font-size:12.5px;opacity:.7}
.text{white-space:pre-line;font-size:13.5px;margin:4px 0 8px}.prompt{font-size:11.5px;opacity:.6;margin-top:6px}
.vs{display:flex;gap:10px;flex-wrap:wrap}.v{position:relative;cursor:pointer;border:4px solid transparent;border-radius:8px;line-height:0}
.v img{width:min(42vw,300px);height:auto;border-radius:4px}.v.on{border-color:#e0a800}.v span{position:absolute;left:6px;top:6px;line-height:1;background:#2b2119;color:#fff;font-weight:800;padding:3px 7px;border-radius:5px}
.v.on span{background:#e0a800;color:#2b2119}.v.on span::after{content:' ✓ picked'}
textarea{width:calc(100% - 28px);margin:8px 14px;height:90px;font:12px monospace}
</style></head><body>
<header><b>'''+TITLE+''' · pick each card's picture</b><span id="count"></span><button onclick="copyPicks()">Copy picks</button><button onclick="firstForRest()">Version 1 for the rest</button></header>
<main>
<p style="margin:12px 14px">Tap the version you want for each card (it turns gold). Your picks are kept in this browser. When you're done, <b>Copy picks</b> and paste them to Claude (or into <code>tools/dc-art/picks-'''+SET+'''.txt</code>). A card with neither picked can be redone with a new prompt: say which and what's wrong.</p>
<textarea id="out" readonly placeholder="Copy picks fills this in too"></textarea>
'''
group = None
for c in cards:
    if c['group'] != group:
        group = c['group']
        page += f'<h2>{html.escape(group)}</h2>\n'
    vs = ''.join(f'<div class="v" data-id="{c["id"]}" data-n="{n}" onclick="pick(this)"><img loading="lazy" src="thumbs/{c["id"]}_{n}.jpg" alt=""><span>{n}</span></div>' for n in c['versions']) or '<i>No picture yet.</i>'
    page += (f'<div class="card" id="c-{c["id"]}"><div class="name">{html.escape(c["name"])}</div><div class="line">{html.escape(c["line"])}</div>'
             f'<div class="text">{html.escape(c["text"])}</div><div class="vs">{vs}</div><div class="prompt">Prompt: {html.escape(c["prompt"])}</div></div>\n')
page += '''</main><script>
const KEY='''+json.dumps('dcReworkArtPicks' if SET == 'rw' else 'dcOriginsArtPicks')+''', ids=[...document.querySelectorAll('.card')].map(e=>e.id.slice(2));
let picks=JSON.parse(localStorage.getItem(KEY)||'{}');
function show(){document.querySelectorAll('.v').forEach(v=>v.classList.toggle('on',picks[v.dataset.id]==v.dataset.n));
 document.querySelectorAll('.card').forEach(c=>c.classList.toggle('done',!!picks[c.id.slice(2)]));
 document.getElementById('count').textContent=Object.keys(picks).length+' of '+ids.length+' picked';}
function pick(v){picks[v.dataset.id]=v.dataset.n;localStorage.setItem(KEY,JSON.stringify(picks));show();}
function firstForRest(){document.querySelectorAll('.card').forEach(c=>{const id=c.id.slice(2),v=c.querySelector('.v');if(!picks[id]&&v)picks[id]=v.dataset.n});localStorage.setItem(KEY,JSON.stringify(picks));show();}
function copyPicks(){const s=ids.filter(i=>picks[i]).map(i=>i+'='+picks[i]).join(' ');document.getElementById('out').value=s;navigator.clipboard&&navigator.clipboard.writeText(s);}
show();
</script></body></html>'''
with open(os.path.join(DEST, 'index.html'), 'w', encoding='utf-8') as f:
    f.write(page)
print(f'{len(cards)} cards, {total} pictures; {len(missing)} with none yet{": " + " ".join(missing[:12]) if missing else ""}')
print(os.path.join(DEST, 'index.html'))
