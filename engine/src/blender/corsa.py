# Martin's Corsa: small silver five-door hatchback, a bit battered (replacement front passenger door in a not-quite
# silver, sagging scuffed bumper corner, rust spots). Same footprint as corsa() in web/engine/environments/driveway.js:
# 2.9 m long, 1.25 m wide, wheels r 0.27 at x ±0.95. Front faces -x; the passenger side (+z) faces the camera.
# Run (from engine/):  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python src/blender/corsa.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lowpoly import Kit, arch, AXLE_Z

k = Kit("corsa")
silver = k.mat("body", "#b9bec5"); silverDark = k.mat("scuff", "#9da3ab"); oddDoor = k.mat("odddoor", "#aab1a3")
glass = k.mat("glass", "#2d3a46"); black = k.mat("trim", "#26282b"); rubber = k.mat("tyre", "#1d1d1f"); steel = k.mat("wheel", "#9da3ab")
cap = k.mat("hubcap", "#c9ccd1"); lamp = k.mat("headlight", "#f4f1e3"); tail = k.mat("taillight", "#c0392b"); amber = k.mat("indicator", "#e8902a")
plateW = k.mat("plate_front", "#f7f5ee"); plateY = k.mat("plate_rear", "#f2d23c"); rust = k.mat("rust", "#8b4a2b"); seam = k.mat("seam", "#7d838b")

HW = 0.625                                                   # lower body half-width
def hw_low(y): return HW
def hw_top(y): return 0.56 - 0.1 * min(1, max(0, (y - 0.78) / 0.38))   # greenhouse leans in towards the roof

# lower body: side profile with the wheel arches cut out, extruded across the car
lower = [(-1.45, 0.22), (-1.49, 0.40), (-1.46, 0.55), (-1.36, 0.64), (-0.80, 0.78), (1.34, 0.80), (1.45, 0.76), (1.49, 0.55), (1.46, 0.22),
         (1.28, 0.22), *arch(0.95, 0.27, 0.33), (0.62, 0.22), (-0.62, 0.22), *arch(-0.95, 0.27, 0.33), (-1.28, 0.22)]
k.prism("body_lower", lower, -HW, HW, silver, bev=0.05, seg=2, angle=30)
# greenhouse (roof, pillars) in body colour; glass plates sit on top of it
top = [(-0.80, 0.78), (-0.28, 1.16), (1.0, 1.14), (1.36, 0.80)]
k.prism("body_top", top, -1, 1, silver, zmap=lambda z, y: z * hw_top(y), bev=0.03, angle=30)
for s, side in ((1, "near"), (-1, "far")):
    k.side_panel(f"window_front_{side}", [(-0.66, 0.83), (-0.31, 1.10), (0.20, 1.10), (0.20, 0.83)], glass, s, hw_top)
    k.side_panel(f"window_rear_{side}", [(0.30, 0.83), (0.30, 1.10), (0.80, 1.09), (1.02, 0.83)], glass, s, hw_top)
    for i, (x, y0, y1) in enumerate([(-0.61, 0.28, 0.77), (0.25, 0.26, 0.77), (0.99, 0.62, 0.78)]):   # door shut lines
        k.side_panel(f"seam_{side}_{i}", [(x - 0.006, y0), (x - 0.006, y1), (x + 0.006, y1), (x + 0.006, y0)], seam, s, hw_low, t=0.002)
    for x in (-0.08, 0.72):
        k.box(f"handle_{side}_{x}", 0.14, 0.03, 0.03, black, (x, 0.66, s * (HW + 0.015)), bev=0.008)
    k.box(f"mirror_{side}", 0.1, 0.08, 0.14, black, (-0.64, 0.86, s * (HW + 0.05)), bev=0.02, seg=2)
    k.box(f"mirror_arm_{side}", 0.05, 0.03, 0.08, black, (-0.66, 0.82, s * (HW - 0.01)))
k.slope_panel("windscreen", (-0.80, 0.78), (-0.28, 1.16), glass, hw_top, inset=0.06, shrink=0.04)
k.slope_panel("rear_glass", (1.0, 1.14), (1.36, 0.80), glass, hw_top, inset=0.1, shrink=0.05)
for z in (-0.18, 0.22):
    k.box(f"wiper_{z}", 0.03, 0.015, 0.4, black, (-0.75, 0.82, z))

# the replacement passenger door (camera side), scuffs and rust
k.side_panel("odd_door", [(-0.60, 0.29), (-0.60, 0.77), (0.24, 0.77), (0.24, 0.27)], oddDoor, 1, hw_low, t=0.003, out=0.002)
for i, (x, y) in enumerate([(1.22, 0.63), (1.02, 0.70), (-0.45, 0.33)]):
    k.side_panel(f"rust_{i}", [(x - 0.03, y - 0.02), (x - 0.03, y + 0.02), (x + 0.03, y + 0.02), (x + 0.03, y - 0.02)], rust, 1, hw_low, t=0.002, out=0.008)

# bumpers, sills, lights, plates, grille
k.box("bumper_front", 0.1, 0.16, 2 * HW + 0.02, black, (-1.46, 0.3, 0), bev=0.03, seg=2)
k.box("bumper_rear", 0.1, 0.16, 2 * HW + 0.02, black, (1.47, 0.3, 0), bev=0.03, seg=2)
k.box("bumper_sag", 0.16, 0.12, 0.05, silverDark, (-1.40, 0.27, HW - 0.005), rot=(0, 0.18, 0), bev=0.015)   # scuffed corner, dropped
k.box("sills", 1.2, 0.06, 2 * HW + 0.03, black, (0, 0.25, 0))
k.box("grille", 0.03, 0.06, 0.5, black, (-1.49, 0.47, 0))
for s in (1, -1):
    k.box(f"headlight_{s}", 0.12, 0.09, 0.26, lamp, (-1.42, 0.58, s * 0.4), rot=(0, 0.5, 0), bev=0.015)
    k.box(f"indicator_{s}", 0.05, 0.04, 0.08, amber, (-1.45, 0.53, s * 0.56), bev=0.01)
    k.box(f"taillight_{s}", 0.06, 0.16, 0.18, tail, (1.475, 0.64, s * 0.45), bev=0.015)
k.box("plate_front", 0.02, 0.1, 0.4, plateW, (-1.52, 0.34, 0))
k.box("plate_rear", 0.02, 0.1, 0.4, plateY, (1.50, 0.47, 0))

# wheels: tyre, steel wheel, hubcap
for x in (0.95, -0.95):
    for s in (1, -1):
        tag = f"{'R' if x > 0 else 'F'}{'n' if s > 0 else 'f'}"
        k.cyl(f"tyre_{tag}", 0.27, 0.19, rubber, (x, 0.27, s * (HW - 0.09)), rot=AXLE_Z, seg=14, bev=0.035)
        k.cyl(f"wheel_{tag}", 0.17, 0.2, steel, (x, 0.27, s * (HW - 0.085)), rot=AXLE_Z, seg=10)
        k.cyl(f"cap_{tag}", 0.06, 0.02, cap, (x, 0.27, s * (HW + 0.02)), rot=AXLE_Z, seg=8)

k.export("corsa")
