# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.3.5", "pillow==12.1.0"]
# ///
"""The biscuit material at half the size, for phones. Run from cat-simulator with uv run blender/biscuits_phone.py.

Reads the shipped maps and never writes to them. Colour is averaged in linear light,
normals as vectors that are brought back to length 1, roughness as it is.
"""
from pathlib import Path

import numpy as np
from PIL import Image

SHIPPED = Path("public/biscuits")
PHONE = SHIPPED / "phone"


def read(name):
    return np.asarray(Image.open(SHIPPED / f"{name}.webp").convert("RGB"), dtype=np.float64) / 255


def halve(a):
    return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4


def write(name, a):
    Image.fromarray(np.round(np.clip(a, 0, 1) * 255).astype(np.uint8)).save(PHONE / f"{name}.webp", lossless=True, quality=100, method=6)


def linear(c):
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def srgb(c):
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


PHONE.mkdir(exist_ok=True)
write("crumb", srgb(halve(linear(read("crumb")))))
write("roughness", halve(read("roughness")))
n = halve(read("normal") * 2 - 1)
write("normal", n / np.linalg.norm(n, axis=2, keepdims=True) / 2 + .5)
