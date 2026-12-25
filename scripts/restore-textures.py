#!/usr/bin/env python3
"""Restore the exact Poly Haven maps referenced by the supplied glTF files.

The original checkout contains GLTF/BIN meshes and an HDRI but no JPG maps.
This optional maintenance script retrieves the CC0 mirrors through GitHub's
API (not a runtime dependency), then lossily optimizes the 2K JPEGs to keep
this repository reasonably small. The resulting filenames match the GLTFs.
"""
import base64
import concurrent.futures
import io
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
REPOS = {
    'asphalt_01': 'asphalt-and-bitumen', 'asphalt_02': 'asphalt-and-bitumen',
    'asphalt_pit_lane': 'asphalt-and-bitumen', 'brown_mud_dry': 'ground-and-terrain',
    'concrete_debris': 'concrete', 'concrete_wall_004': 'concrete',
    'metal_grate_rusty': 'metal', 'pebble_embedded_pavement': 'concrete-2',
    'red_brick_03': 'brick-and-block-3', 'roof_07': 'ceramic',
    'rusty_metal_grid': 'metal', 'sparse_grass': 'ground-and-terrain-5',
    'weathered_brown_planks': 'wood-3',
}


def gh(endpoint):
    return json.loads(subprocess.check_output(['gh', 'api', endpoint], text=True))


def restore(asset):
    from PIL import Image
    name, category = asset
    repo = f'zuujis-cc0/polyhaven-textures-{category}'
    destination = ROOT / 'public' / 'textures' / name
    destination.mkdir(parents=True, exist_ok=True)
    gltf = json.loads((ROOT / f'{name}_2k.gltf').read_text())
    wanted = {Path(i['uri']).name for i in gltf.get('images', [])}
    for kind in ('diff', 'nor_gl', 'ao', 'disp'):
        wanted.add(f'{name}_{kind}_2k.jpg')
    entries = gh(f'repos/{repo}/contents/{name}/2k')
    for entry in entries:
        if entry['name'] not in wanted:
            continue
        target = destination / entry['name']
        if target.exists():
            continue
        blob = gh(f'repos/{repo}/git/blobs/{entry["sha"]}')
        data = base64.b64decode(blob['content'])
        image = Image.open(io.BytesIO(data)).convert('RGB')
        is_normal = '_nor_' in entry['name']
        image.save(target, format='JPEG', quality=87 if not is_normal else 91,
                   subsampling=0 if is_normal else 2, optimize=True, progressive=True)
        print(f'{name}: {entry["name"]} ({target.stat().st_size:,} bytes)', flush=True)
    return name


if __name__ == '__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
        list(executor.map(restore, REPOS.items()))
    env = ROOT / 'public' / 'env'
    env.mkdir(parents=True, exist_ok=True)
    source = ROOT / 'urban_street_03_2k.hdr'
    target = env / source.name
    if not target.exists():
        import shutil
        shutil.copy2(source, target)
    print('Restored all texture maps and HDRI.')
