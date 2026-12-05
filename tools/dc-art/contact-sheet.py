# A contact sheet of generated DC art, to compare variants at a glance: tools/dc-art/sheet.jpg (not committed).
#   A:\ComfyUI\python_embeded\python.exe tools\dc-art\contact-sheet.py              everything in output/dc
#   A:\ComfyUI\python_embeded\python.exe tools\dc-art\contact-sheet.py punch kick   only these cards
#   A:\ComfyUI\python_embeded\python.exe tools\dc-art\contact-sheet.py --from 3 bane only versions 3 and up
#   ... contact-sheet.py --set jld                 only one set's cards (prompts-<set>.json: jld, bn, wl or sr); SHEET=path to save elsewhere
import glob, os, sys
from PIL import Image, ImageDraw

OUT_DIR = os.environ.get('COMFY_OUT', r'A:\ComfyUI\ComfyUI\output\dc')
HERE = os.path.dirname(os.path.abspath(__file__))
CELL, COLS = 256, 4
args = sys.argv[1:]
first = int(args[args.index('--from') + 1]) if '--from' in args else 1   # --from 3: only versions 3 and up
only = [a for i, a in enumerate(args) if a not in ('--from', '--set') and (i == 0 or args[i - 1] not in ('--from', '--set'))]
if '--set' in args:   # --set jld, bn, wl or sr: only that set's cards (prompts-<set>.json)
    import json
    with open(os.path.join(HERE, f"prompts-{args[args.index('--set') + 1]}.json"), encoding='utf-8') as f:
        only = list(json.load(f)['cards'])
num = lambda f: int(os.path.basename(f).rsplit('_', 2)[1])
files = sorted(f for f in glob.glob(os.path.join(OUT_DIR, '*.png'))
               if (not only or os.path.basename(f).rsplit('_', 2)[0] in only) and num(f) >= first)
rows = (len(files) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * CELL, max(1, rows) * (CELL + 18)), 'white')
draw = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    x, y = (i % COLS) * CELL, (i // COLS) * (CELL + 18)
    sheet.paste(Image.open(f).convert('RGB').resize((CELL, CELL)), (x, y + 18))
    draw.text((x + 4, y + 3), os.path.basename(f)[:-4], fill='black')
out = os.environ.get('SHEET', os.path.join(HERE, 'sheet.jpg'))
sheet.save(out, quality=85)
print(f'{len(files)} images in sheet.jpg')
