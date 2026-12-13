"""Generates all TiNG-TiNG DuIT icons (PNG + SVG). Run: python3 make_icons.py  (needs Pillow)"""
import math
from PIL import Image, ImageDraw

NAVY = "#0E1F2B"; NAVY2 = "#16303F"
GOLD_L = "#FFD36B"; GOLD_D = "#E0A21F"; GOLD_RIM = "#FFE9A8"

def geometry(S, coin_r, cy, spark_c, spark_s):
    cx = S / 2
    r = coin_r * S
    cy = cy * S
    def pt(a, rad):
        return (cx + rad * math.cos(math.radians(a)), cy + rad * math.sin(math.radians(a)))
    vr = r / math.cos(math.radians(22.5))   # vertex radius so flats sit at r
    verts = {a: pt(a, vr) for a in (22.5 + 45 * k for k in range(8))}
    mid135, mid315 = pt(135, r), pt(315, r)
    light = [mid135] + [verts[a] for a in (157.5, 202.5, 247.5, 292.5)] + [mid315]
    dark = [mid315] + [verts[a] for a in (337.5, 22.5, 67.5, 112.5)] + [mid135]
    ring = [pt(a, vr * 0.80) for a in (22.5 + 45 * k for k in range(8))]
    u = r  # T glyph in units of coin radius
    bar = [(cx - .44*u, cy - .42*u), (cx + .44*u, cy - .42*u), (cx + .44*u, cy - .20*u), (cx - .44*u, cy - .20*u)]
    stem = [(cx - .11*u, cy - .20*u), (cx + .11*u, cy - .20*u), (cx + .11*u, cy + .44*u), (cx - .11*u, cy + .44*u)]
    sx, sy = spark_c[0] * S, spark_c[1] * S
    k = spark_s * S
    spark = [(sx, sy - k), (sx + .22*k, sy - .22*k), (sx + k, sy), (sx + .22*k, sy + .22*k),
             (sx, sy + k), (sx - .22*k, sy + .22*k), (sx - k, sy), (sx - .22*k, sy - .22*k)]
    return dict(light=light, dark=dark, ring=ring, bar=bar, stem=stem, spark=spark, width=max(2, S * 0.012))

def render(size, maskable=False, rounded=True, bg=True):
    SS = 4; S = size * SS
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bg:
        if maskable or not rounded:
            d.rectangle([0, 0, S, S], fill=NAVY)
        else:
            d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=NAVY)
        # subtle sharp diagonal facet on the background
        facet = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        fd = ImageDraw.Draw(facet)
        fd.polygon([(S * .55, 0), (S, 0), (S, S * .45)], fill=NAVY2)
        mask = Image.new("L", (S, S), 0)
        md = ImageDraw.Draw(mask)
        if maskable or not rounded:
            md.rectangle([0, 0, S, S], fill=255)
        else:
            md.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
        img.paste(facet, (0, 0), Image.composite(facet.split()[3], Image.new("L", (S, S), 0), mask))
        d = ImageDraw.Draw(img)
    if maskable:
        g = geometry(S, 0.27, 0.52, (0.70, 0.31), 0.065)
    else:
        g = geometry(S, 0.335, 0.53, (0.775, 0.235), 0.085)
    d.polygon(g["light"], fill=GOLD_L)
    d.polygon(g["dark"], fill=GOLD_D)
    d.line(g["ring"] + [g["ring"][0]], fill=NAVY, width=int(g["width"] * 1.4), joint="curve")
    d.polygon(g["bar"], fill=NAVY)
    d.polygon(g["stem"], fill=NAVY)
    d.polygon(g["spark"], fill="#FFFFFF")
    return img.resize((size, size), Image.LANCZOS)

def svg(size=512):
    g = geometry(size, 0.335, 0.53, (0.775, 0.235), 0.085)
    P = lambda pts: " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">
<rect width="{size}" height="{size}" rx="{size*0.22:.0f}" fill="{NAVY}"/>
<polygon points="{size*.55:.0f},0 {size},0 {size},{size*.45:.0f}" fill="{NAVY2}"/>
<polygon points="{P(g['light'])}" fill="{GOLD_L}"/>
<polygon points="{P(g['dark'])}" fill="{GOLD_D}"/>
<polygon points="{P(g['ring'])}" fill="none" stroke="{NAVY}" stroke-width="{g['width']*1.4:.1f}" stroke-linejoin="round"/>
<polygon points="{P(g['bar'])}" fill="{NAVY}"/>
<polygon points="{P(g['stem'])}" fill="{NAVY}"/>
<polygon points="{P(g['spark'])}" fill="#fff"/>
</svg>
'''

render(192).save("icons/icon-192.png")
render(512).save("icons/icon-512.png")
render(512, maskable=True).save("icons/icon-maskable-512.png")
render(180, maskable=True).save("icons/apple-touch-icon.png")
render(48).save("icons/favicon-48.png")
open("icons/icon.svg", "w").write(svg())
print("icons done")
