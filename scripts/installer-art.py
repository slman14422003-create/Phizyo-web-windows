#!/usr/bin/env python3
"""Generates the setup-wizard artwork (no text on purpose: Arabic/Persian text baked into a bitmap would not mirror per language).
Output: build/installerSidebar.bmp + uninstallerSidebar.bmp (164x314), build/installerHeader.bmp (150x57).  Needs Pillow."""
import os
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'build')
BG, TERRA, SOFT = (25, 25, 22), (224, 150, 122), (242, 161, 126)

def pulse(d, x0, y, w, amp, width, color):
    pts = [(0, 0), (.22, 0), (.34, -.55), (.5, .9), (.62, -.35), (.72, 0), (1, 0)]
    d.line([(x0 + p[0] * w, y + p[1] * amp) for p in pts], fill=color, width=width, joint='curve')

def sidebar(path):
    W, H = 164 * 4, 314 * 4                      # draw 4x, downsample for smooth edges
    im = Image.new('RGB', (W, H), BG); g = Image.new('RGB', (W, H), BG)
    glow = Image.new('RGB', (W, H), (0, 0, 0)); gd = ImageDraw.Draw(glow)
    gd.ellipse([-W * .5, H * .08, W * 1.5, H * .78], fill=(150, 78, 52))
    glow = glow.filter(ImageFilter.GaussianBlur(170))
    im = Image.blend(im, Image.composite(glow, im, Image.new('L', (W, H), 255)), .55)
    d = ImageDraw.Draw(im)
    s = 92 * 4; x = (W - s) // 2; y = int(H * .26)
    d.rounded_rectangle([x, y, x + s, y + s], radius=26 * 4, fill=(180, 112, 90))
    pulse(d, x + 14 * 4, y + s * .52, s - 28 * 4, 26 * 4, 6 * 4, (255, 255, 255))
    for i, a in enumerate((70, 46, 30)):          # faint rings under the logo
        r = (70 + i * 36) * 4; cx, cy = W // 2, y + s // 2
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=tuple(int(BG[k] + (TERRA[k] - BG[k]) * a / 255) for k in range(3)), width=2 * 4)
    pulse(d, 18 * 4, H * .84, W - 36 * 4, 16 * 4, 3 * 4, (110, 70, 56))
    im.resize((164, 314), Image.LANCZOS).save(path, 'BMP')

def header(path):
    W, H = 150 * 4, 57 * 4
    im = Image.new('RGB', (W, H), (255, 255, 255)); d = ImageDraw.Draw(im)
    s = 40 * 4; x = (W - s) // 2; y = (H - s) // 2
    d.rounded_rectangle([x, y, x + s, y + s], radius=12 * 4, fill=(40, 24, 15))
    pulse(d, x + 6 * 4, y + s * .52, s - 12 * 4, 11 * 4, 3 * 4, SOFT)
    im.resize((150, 57), Image.LANCZOS).save(path, 'BMP')

os.makedirs(OUT, exist_ok=True)
sidebar(os.path.join(OUT, 'installerSidebar.bmp')); sidebar(os.path.join(OUT, 'uninstallerSidebar.bmp')); header(os.path.join(OUT, 'installerHeader.bmp'))
print('written to', OUT)
