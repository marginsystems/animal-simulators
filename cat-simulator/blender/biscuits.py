# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.3.5", "pillow==12.1.0", "scipy==1.16.3"]
# ///
"""Original biscuit material. Regenerate from cat-simulator with uv run blender/biscuits.py.

One seamless 60 mm tile. RGB is sRGB albedo. The other maps store linear
roughness and tangent-space normals with green pointing towards increasing V.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

N = 1024
random = np.random.default_rng(2412)


def noise(radius):
    blurred = gaussian_filter(random.standard_normal((N, N)), radius, mode="wrap")
    return (blurred - blurred.mean()) / blurred.std()


def fade(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# Dough tears between expanding patches. Warp the boundaries and let some
# join back up, with smaller gas pockets in the crumb between cracks.
sites = cKDTree(random.random((68, 2)) * N, boxsize=N)
xy = np.indices((N, N)).transpose(1, 2, 0)
warp = np.stack([noise(14) * 10 + noise(3) * 2.5 for _ in range(2)], axis=-1)
distances, _ = sites.query((xy + warp) % N, k=2)
gap = distances[..., 1] - distances[..., 0]
crack = fade(6, 0, gap) * fade(-0.7, 0.5, noise(30))
grain, flour, batch = noise(0.9), noise(5), noise(32)
holes = fade(1.15, 2.3, noise(2.8) + grain * 0.25)
sugar = fade(1.9, 3, grain + 0.2 * flour)
toast = 0.40 * batch + 0.28 * flour + 0.2 * grain - holes - 1.45 * crack
albedo = [211 + toast * 24 + sugar * 30, 149 + toast * 33 + sugar * 48, 83 + toast * 29 + sugar * 42]
roughness = 0.80 - grain * 0.046 + holes * 0.1 + crack * 0.1 - sugar * 0.24

# Height in millimetres. Image rows count down while Three's V counts up.
z = 0.12 * batch + 0.055 * flour + 0.017 * grain - 0.14 * holes - 0.31 * crack
slope = [(np.roll(z, -1, axis) - np.roll(z, 1, axis)) * N / 120 for axis in (0, 1)]
normal = np.stack([-slope[1], slope[0], np.ones_like(z)], axis=-1)
normal /= np.linalg.norm(normal, axis=-1, keepdims=True)

out = Path(__file__).resolve().parents[1] / "public" / "biscuits"
out.mkdir(parents=True, exist_ok=True)
for name, data in (("crumb", np.stack(albedo, axis=-1)), ("normal", normal * 127.5 + 127.5),
                   ("roughness", roughness * 255)):
    pixels = np.clip(data + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(pixels).save(out / f"{name}.webp", lossless=True, method=6)
