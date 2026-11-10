# Turns the picked ComfyUI images into the app's card art: public/dc-art/<id>.webp (512 x 512, cards on the table)
# and <id>-1024.webp (1024 x 1024, a card read in full or revealed: a phone needs ~3 device pixels a point).
# Run with ComfyUI's own Python (it has Pillow):
#   A:\ComfyUI\python_embeded\python.exe tools\dc-art\make-webp.py              variant 1 of every card
#   A:\ComfyUI\python_embeded\python.exe tools\dc-art\make-webp.py riddler=2     riddler_00002_.png for the Riddler
# A card with no pick and no picture yet is written from its first version; pass every set's picks to rebuild:
#   make-webp.py $(cat tools/dc-art/picks.txt) $(cat tools/dc-art/picks-jld.txt) $(cat tools/dc-art/picks-rw.txt) $(cat tools/dc-art/picks-bn.txt) $(cat tools/dc-art/picks-or.txt)
#   make-webp.py --set=bn $(cat tools/dc-art/picks-bn.txt)    only one set's cards (base, jld, rw, bn, or or wl); the others are left alone
import glob, json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT_DIR = os.environ.get('COMFY_OUT', r'A:\ComfyUI\ComfyUI\output\dc')
DEST = os.path.join(ROOT, 'public', 'dc-art')
SIZE = 512

SHEETS = {'base': 'prompts.json', 'jld': 'prompts-jld.json', 'rw': 'prompts-rw.json', 'bn': 'prompts-bn.json', 'or': 'prompts-or.json', 'wl': 'prompts-wl.json'}
only_set = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--set=')), None)
ids, aliases = [], {}
for key, name in SHEETS.items():
    if only_set and key != only_set:
        continue
    with open(os.path.join(ROOT, 'tools', 'dc-art', name), encoding='utf-8') as f:
        sheet = json.load(f)
    ids += [k.replace('hero:', '') for k in sheet['cards']]
    aliases.update(sheet.get('aliases', {}))
picks = dict(a.split('=') for a in sys.argv[1:] if '=' in a and not a.startswith('--'))
# -id: leave that card out (it waits on a redo), and any card that reuses its picture
skip = {a[1:] for a in sys.argv[1:] if a.startswith('-') and not a.startswith('--')}
os.makedirs(DEST, exist_ok=True)

made = 0
for card in ids:
    if card in skip:
        continue
    files = sorted(glob.glob(os.path.join(OUT_DIR, f'{card}_*.png')))
    files = [f for f in files if re.fullmatch(rf'{re.escape(card)}_\d+_\.png', os.path.basename(f))]
    if not files:
        continue
    # A pick is the number in the file's name (riddler=3 is riddler_00003_.png); otherwise the first.
    want = os.path.join(OUT_DIR, f'{card}_{int(picks[card]):05d}_.png') if card in picks else files[0]
    if not os.path.exists(want):
        print(f'{card}: no {os.path.basename(want)}, skipped')
        continue
    src = want
    full = Image.open(src).convert('RGB')
    full.resize((SIZE, SIZE), Image.LANCZOS).save(os.path.join(DEST, f'{card}.webp'), 'WEBP', quality=80, method=6)
    full.resize((1024, 1024), Image.LANCZOS).save(os.path.join(DEST, f'{card}-1024.webp'), 'WEBP', quality=78, method=6)
    made += 1
print(f'{made} images written to {DEST}')

# A card that reuses another's picture (Justice League Dark's Punch, a character drawn as its card): copy the files.
import shutil
for card, src in aliases.items():
    if src in skip:
        continue
    for suffix in ('', '-1024'):
        a = os.path.join(DEST, f'{src}{suffix}.webp')
        if os.path.exists(a):
            shutil.copyfile(a, os.path.join(DEST, f'{card}{suffix}.webp'))

# The list the app reads, so it only asks for images that exist (components/dc/artImages.ts).
have = sorted(os.path.splitext(f)[0] for f in os.listdir(DEST) if f.endswith('.webp') and not f.endswith('-1024.webp'))
with open(os.path.join(ROOT, 'src', 'components', 'dc', 'artImages.ts'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('// Written by tools/dc-art/make-webp.py: the cards with a picture in public/dc-art/ (the rest keep their drawing).\n')
    f.write('export const ART_IMAGES: ReadonlySet<string> = new Set([\n')
    for i in range(0, len(have), 6):
        f.write('  ' + ', '.join(f"'{h}'" for h in have[i:i + 6]) + ',\n')
    f.write('])\n')
print(f'{len(have)} cards listed in artImages.ts')
