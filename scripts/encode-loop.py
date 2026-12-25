"""Turns one exercise's frames into WebP loops. Called by render-demos.mjs.

    python scripts/encode-loop.py <frames dir> <backdrops dir> <out prefix> <ms per frame> <still index>

Writes <prefix>.day.webp, <prefix>.night.webp and a small still for each. Pillow is used rather than
ffmpeg because it writes regular key frames, which stop stray pixels from piling up in the background.
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

QUALITY = 64
STILL = 240

frames_dir, backdrops, prefix, duration, still = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
frames = [Image.open(path).convert('RGBA') for path in sorted(Path(frames_dir).glob('*.png'))]


def write(name: str) -> None:
    backdrop = Image.open(Path(backdrops) / f'{name}.png').convert('RGBA')
    shots = [Image.alpha_composite(backdrop, frame).convert('RGB') for frame in frames]
    shots[0].save(f'{prefix}.{name}.webp', save_all=True, append_images=shots[1:], duration=duration, loop=0, quality=QUALITY, method=4)
    shots[still].resize((STILL, STILL), Image.LANCZOS).save(f'{prefix}.{name}.still.webp', quality=74, method=6)


with ThreadPoolExecutor(2) as pool:
    list(pool.map(write, ['day', 'night']))
