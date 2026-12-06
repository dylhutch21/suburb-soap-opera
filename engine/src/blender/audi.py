# Kevin's white Audi A3-style hatchback on finance: clean, low and sleek, big black single-frame grille, slim LED
# lights, five-spoke alloys, no badges. Same footprint as audi() in web/engine/environments/driveway.js:
# 3.1 m long, 1.3 m wide, wheels r 0.29 at x ±1.0. Front faces -x; +z faces the camera.
# Run (from engine/):  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python src/blender/audi.py
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lowpoly import Kit, arch, AXLE_Z

k = Kit("audi")
white = k.mat("body", "#f2f3f5"); crease = k.mat("crease", "#dfe1e5"); seam = k.mat("seam", "#c4c8ce")
glass = k.mat("glass", "#1f2a35"); black = k.mat("trim", "#141518"); sill = k.mat("sill", "#2a2b2e"); rubber = k.mat("tyre", "#1d1d1f")
alloy = k.mat("alloy", "#c3c7cc"); recess = k.mat("wheel_recess", "#3a3d42"); led = k.mat("headlight", "#e9f3ff"); tail = k.mat("taillight", "#b3202a")
chrome = k.mat("chrome", "#d6d9de"); plateW = k.mat("plate_front", "#f7f5ee"); plateY = k.mat("plate_rear", "#f2d23c"); slat = k.mat("grille_slat", "#2c2e33")

HW = 0.65
def hw_low(y): return HW
def hw_top(y): return 0.58 - 0.12 * min(1, max(0, (y - 0.74) / 0.34))

lower = [(-1.53, 0.20), (-1.58, 0.36), (-1.56, 0.52), (-1.44, 0.62), (-0.62, 0.74), (1.40, 0.78), (1.53, 0.73), (1.57, 0.50), (1.54, 0.20),
         (1.35, 0.20), *arch(1.0, 0.29, 0.35), (0.65, 0.20), (-0.65, 0.20), *arch(-1.0, 0.29, 0.35), (-1.35, 0.20)]
k.prism("body_lower", lower, -HW, HW, white, bev=0.06, seg=2, angle=30)
top = [(-0.62, 0.74), (-0.05, 1.08), (0.95, 1.07), (1.42, 0.78)]
k.prism("body_top", top, -1, 1, white, zmap=lambda z, y: z * hw_top(y), bev=0.03, angle=30)
for s, side in ((1, "near"), (-1, "far")):
    k.side_panel(f"window_front_{side}", [(-0.50, 0.79), (-0.09, 1.035), (0.42, 1.035), (0.42, 0.79)], glass, s, hw_top)
    k.side_panel(f"window_rear_{side}", [(0.52, 0.79), (0.52, 1.035), (0.93, 1.03), (1.20, 0.79)], glass, s, hw_top)
    k.side_panel(f"window_line_{side}", [(-0.48, 0.765), (-0.48, 0.78), (1.22, 0.78), (1.22, 0.765)], chrome, s, hw_top, t=0.003)
    k.side_panel(f"crease_{side}", [(-0.62, 0.70), (-0.62, 0.715), (1.36, 0.725), (1.36, 0.71)], crease, s, hw_low, t=0.003)
    for i, (x, y0, y1) in enumerate([(-0.53, 0.3, 0.74), (0.47, 0.24, 0.76), (1.22, 0.66, 0.77)]):
        k.side_panel(f"seam_{side}_{i}", [(x - 0.005, y0), (x - 0.005, y1), (x + 0.005, y1), (x + 0.005, y0)], seam, s, hw_low, t=0.002)
    for x in (-0.05, 0.75):
        k.box(f"handle_{side}_{x}", 0.16, 0.03, 0.03, crease, (x, 0.71, s * (HW + 0.012)), bev=0.008)
    k.box(f"mirror_{side}", 0.12, 0.08, 0.15, white, (-0.5, 0.82, s * (HW + 0.05)), bev=0.025, seg=2)
    k.box(f"mirror_base_{side}", 0.08, 0.03, 0.08, black, (-0.53, 0.78, s * (HW - 0.01)))
k.slope_panel("windscreen", (-0.62, 0.74), (-0.05, 1.08), glass, hw_top, inset=0.06, shrink=0.04)
k.slope_panel("rear_glass", (0.95, 1.07), (1.42, 0.78), glass, hw_top, inset=0.1, shrink=0.06)

# front: big single-frame grille with slats, slim LED headlights; rear: slim tail lights
k.box("grille", 0.06, 0.26, 0.58, black, (-1.565, 0.38, 0), bev=0.03, seg=2, taper=(1, 0.86))
for y in (0.3, 0.37, 0.44):
    k.box(f"grille_slat_{y}", 0.02, 0.012, 0.5, slat, (-1.595, y, 0))
k.box("bumper_front", 0.08, 0.1, 2 * HW + 0.02, sill, (-1.54, 0.23, 0), bev=0.03)
k.box("bumper_rear", 0.08, 0.12, 2 * HW + 0.02, sill, (1.55, 0.25, 0), bev=0.03)
k.box("sills", 1.25, 0.06, 2 * HW + 0.03, sill, (0, 0.22, 0))
for s in (1, -1):
    k.box(f"headlight_housing_{s}", 0.12, 0.07, 0.32, black, (-1.47, 0.565, s * 0.42), rot=(0, 0.3, 0), bev=0.012)
    k.box(f"headlight_{s}", 0.125, 0.022, 0.29, led, (-1.475, 0.585, s * 0.42), rot=(0, 0.3, 0))   # LED strip along the top
    k.box(f"foglight_{s}", 0.03, 0.05, 0.12, black, (-1.565, 0.3, s * 0.48), bev=0.01)
    k.box(f"taillight_{s}", 0.06, 0.07, 0.32, tail, (1.545, 0.645, s * 0.42), bev=0.012)
k.box("plate_front", 0.02, 0.1, 0.4, plateW, (-1.6, 0.31, 0))
k.box("plate_rear", 0.02, 0.1, 0.4, plateY, (1.575, 0.47, 0))

# wheels: tyre, dark recess, five-spoke alloy, centre cap
for x in (1.0, -1.0):
    for s in (1, -1):
        tag = f"{'R' if x > 0 else 'F'}{'n' if s > 0 else 'f'}"
        zc = s * (HW - 0.095)
        k.cyl(f"tyre_{tag}", 0.29, 0.21, rubber, (x, 0.29, zc), rot=AXLE_Z, seg=16, bev=0.035)
        k.cyl(f"recess_{tag}", 0.2, 0.215, recess, (x, 0.29, zc), rot=AXLE_Z, seg=12)
        hub = k.empty(f"hub_{tag}", (x, 0.29, zc + s * 0.11))
        for i in range(5):
            a = i * 2 * math.pi / 5
            k.box(f"spoke_{tag}_{i}", 0.19, 0.045, 0.02, alloy, (0.095 * math.cos(a), 0.095 * math.sin(a), 0), parent=hub, rot=(0, -a, 0))
        k.cyl(f"cap_{tag}", 0.045, 0.03, alloy, (x, 0.29, zc + s * 0.115), rot=AXLE_Z, seg=8)

k.export("audi")
