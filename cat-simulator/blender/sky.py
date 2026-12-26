"""Pack the panorama for the game: the whole 4096 x 2048, in one picture of about a megabyte.
python3 blender/sky.py blender/moonlit_golf_4k.hdr public/skies/moonlit_golf/moonlit_golf_4k.webp

It is Christmas night in the game, so the lawn of the photograph lies under snow here: the light and the shadows
on it are those of the photograph, only its colour is not. Sky, moon, trees, huts and the lamps far off are left
as they are, but for a little frost where the moon catches the leaves.
Every channel is stored as (c / (c + K)) ** (1 / 2.2), which leaves room for the moon. src/night.js undoes it.
"""

import sys
import numpy as np
from PIL import Image, ImageFilter

K = 0.15


def radiance(path):
    data = open(path, "rb").read()
    start = data.index(b"\n\n") + 2
    end = data.index(b"\n", start)
    size = data[start:end].split()
    height, width = int(size[1]), int(size[3])
    raw, at = np.frombuffer(data, np.uint8), end + 1
    rgbe = np.zeros((height, width, 4), np.uint8)
    for y in range(height):
        assert raw[at] == 2 and raw[at + 1] == 2, "not run-length encoded"
        at += 4
        for channel in range(4):
            x = 0
            while x < width:
                n = int(raw[at])
                if n > 128:
                    rgbe[y, x : x + n - 128, channel] = raw[at + 1]
                    x, at = x + n - 128, at + 2
                else:
                    rgbe[y, x : x + n, channel] = raw[at + 1 : at + 1 + n]
                    x, at = x + n, at + 1 + n
    scale = np.exp2(rgbe[..., 3].astype(np.float32) - 136)
    return rgbe[..., :3].astype(np.float32) * scale[..., None]


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def soft(x, radius):
    """Blur, all the way round the panorama."""
    n = 4 * radius
    wide = np.concatenate([x[:, -n:], x, x[:, :n]], 1).astype(np.float32)
    k = np.exp(-0.5 * (np.arange(-3 * radius, 3 * radius + 1) / radius) ** 2)
    k /= k.sum()
    m = 3 * radius
    wide = np.pad(wide, ((m, m), (0, 0)), "edge")
    size = wide.shape[0] + len(k)
    f = np.fft.rfft(k, size)[:, None]
    down = np.fft.irfft(np.fft.rfft(wide, size, axis=0) * f, size, axis=0)[2 * m : 2 * m + x.shape[0]]
    size = wide.shape[1] + len(k)
    f = np.fft.rfft(k, size)[None]
    across = np.fft.irfft(np.fft.rfft(down, size, axis=1) * f, size, axis=1)[:, m : m + wide.shape[1]]
    return across[:, n : n + x.shape[1]].astype(np.float32)


def winter(sky):
    r, g, b = np.moveaxis(sky, -1, 0)
    light = 0.3 * r + 0.6 * g + 0.1 * b
    y = np.arange(sky.shape[0])[:, None]
    # Grass has three times as much green as blue, or twice as much in the shadow under a tree. Leaves, hills and roofs have less.
    green, near = g / np.maximum(b, 1e-5), step(1026, 1038, y)
    grass = step(1.9 - 0.62 * near, 2.7 - 0.95 * near, green) * step(1.35, 1.1, r / np.maximum(g, 1e-5)) * step(1000, 1012, y)
    lawn = np.maximum(step(0.3, 0.62, soft(grass, 2)), step(1095, 1125, y))
    # The lie of the land and the shadows on it stay. Single blades do not show under snow.
    broad = soft(light, 9)
    shade = np.clip(broad / 0.0235, 0.16, 1.5) ** 0.85 * np.clip(light / np.maximum(broad, 1e-5), 0.6, 1.5) ** 0.22
    snow = np.array([0.126, 0.110, 0.097], np.float32) * shade[..., None]
    leaves = step(1.12, 1.3, green) * step(1.5, 1.2, r / np.maximum(g, 1e-5)) * step(0.044, 0.032, light) * step(780, 800, y) * (1 - lawn)
    frost = leaves * step(0.006, 0.022, light)
    cold = light[..., None] * np.array([1.4, 1.0, 0.78], np.float32)
    out = sky + (cold - sky) * leaves[..., None]
    out += (np.array([2.6, 2.25, 2.0], np.float32) * light[..., None] - out) * (0.8 * frost)[..., None]
    return out + (snow - out) * lawn[..., None]


if __name__ == "__main__":
    source, target = sys.argv[1:3]
    sky = winter(radiance(source))
    assert sky.shape == (2048, 4096, 3)
    packed = (sky / (sky + K)) ** (1 / 2.2)
    Image.fromarray(np.clip(packed * 255 + 0.5, 0, 255).astype(np.uint8)).save(target, quality=90, method=6)
