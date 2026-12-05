"""Prepare locally served CC0 maps with curl and cwebp. Originals stay in staging."""
from PIL import Image
import hashlib
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[2]
stage = root / 'assets/generated/landscape-inputs'
stage.mkdir(parents=True, exist_ok=True)
out = root / 'src/engine/room-assets'
def source_file(record, name):
    source = stage / name
    if not source.exists():
        subprocess.run(['curl', '-fLsS', record['url'], '-o', str(source)], check=True)
    if hashlib.md5(source.read_bytes()).hexdigest() != record['md5']:
        raise ValueError('Source digest mismatch for ' + name)
    return source


for asset, field, name, encodes in (
    ('red_hill_curve', 'tonemapped', 'coastal-horizon', ((8192, 86), (4096, 86))),
    ('alps_field', 'tonemapped', 'pavilion-horizon', ((4096, 79), (2048, 78))),
    ('white_sandstone_blocks_02', 'Diffuse', 'ashlar', ((1536, 80),)),
    ('marble_01', 'Diffuse', 'veined-stone', ((1280, 81),)),
    ('clean_asphalt', 'Diffuse', 'road-surface', ((2048, 86),)),
    ('marble_cliff_02', 'Diffuse', 'cliff-strata', ((2048, 86),)),
):
    meta = json.loads(subprocess.check_output(['curl', '-fLsS', 'https://api.polyhaven.com/files/' + asset]))
    record = meta[field] if field == 'tonemapped' else meta[field]['2k']['jpg']
    source = source_file(record, asset + '.jpg')
    for i, (width, quality) in enumerate(encodes):
        target = out / (name + ('-compact' if i else '') + '.webp')
        subprocess.run(['cwebp', '-quiet', '-mt', '-resize', str(width), '0', '-q', str(quality),
                        str(source), '-o', str(target)], check=True)

pine = json.loads(subprocess.check_output(['curl', '-fLsS', 'https://api.polyhaven.com/files/pine_tree_01']))
color = Image.open(source_file(pine['twig_diff']['1k']['png'], 'twig_diff.png')).convert('RGBA')
mask = Image.open(source_file(pine['twig_alpha']['1k']['png'], 'twig_alpha.png')).convert('L')
color.putalpha(mask)
w, h = color.size
sprig = color.crop((0, int(h*.025), int(w*.235), int(h*.455))).resize((228, 480), Image.Resampling.LANCZOS)
atlas = Image.new('RGBA', (256, 512))
atlas.paste(sprig, (0, 8))
atlas.paste((255,255,255,255), (237,488,256,512))
atlas.save(out / 'pine-spray.webp', quality=91, method=6)
