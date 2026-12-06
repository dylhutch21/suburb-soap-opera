# Doris's mobility scooter, modelled in Blender and exported as assets/models/scooter.glb.
# Same proportions, colours and seat height (0.62) as web/engine/props/scooter.js; low-poly, flat-shaded.
# Run (from engine/):
#   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python src/blender/scooter.py
# Material names (scooter_body, scooter_trim, ...) are what the engine keys on: "body" takes the colour option.
import bpy, bmesh, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "assets", "models"))

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
col = bpy.context.scene.collection

def T(x, y, z): return Vector((x, -z, y))   # engine axes (y up, rider faces +z) -> Blender (z up)

def mat(name, hexc):
    m = bpy.data.materials.new("scooter_" + name)
    h = hexc.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF"); b.inputs["Base Color"].default_value = (*lin, 1); b.inputs["Roughness"].default_value = 0.9
    m.diffuse_color = (*lin, 1)
    return m

body = mat("body", "#8e1f2f"); trim = mat("trim", "#2a2b2f"); chrome = mat("chrome", "#c9ccd1"); tyre = mat("tyre", "#1b1b1d")
seat = mat("seat", "#2f3036"); foot = mat("footplate", "#3a3b40"); lamp = mat("headlight", "#f4f0d8"); refl = mat("reflector", "#c0392b")
wire = mat("wire", "#9aa0a8"); grip = mat("grip", "#151515"); screen = mat("screen", "#7fa38f")

def obj(name, bm, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.data.materials.append(m)
    col.objects.link(o); o.parent = parent; o.location = loc; o.rotation_euler = rot
    return o

def bevel(o, w, seg=1, angle=40):
    md = o.modifiers.new("Bevel", "BEVEL"); md.width = w; md.segments = seg
    md.limit_method = "ANGLE"; md.angle_limit = math.radians(angle)
    return o

def boxm(name, w, h, d, m, pos, parent=None, rot=(0, 0, 0), bev=0, seg=1, taper=None):
    """w, h, d along engine x, y (up), z (forward). taper=(sx, sz) narrows the top face."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    if taper:
        for v in bm.verts:
            if v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
    o = obj(name, bm, m, parent, T(*pos), rot)
    if bev: bevel(o, bev, seg)
    return o

def cylm(name, r, h, m, pos, parent=None, rot=(0, 0, 0), seg=12, r2=None, bev=0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r if r2 is None else r2, radius2=r, depth=h)
    o = obj(name, bm, m, parent, T(*pos), rot)
    if bev: bevel(o, bev, 1, 30)
    return o

AXLE = (0, math.pi / 2, 0)   # cylinder axis along x
root = bpy.data.objects.new("Scooter", None); col.objects.link(root)

# deck and shrouds
boxm("chassis", 0.56, 0.1, 1.12, trim, (0, 0.16, 0.02), root, bev=0.025)
boxm("footplate", 0.58, 0.05, 0.62, foot, (0, 0.235, 0.1), root, bev=0.015)
for i, z in enumerate([-0.1, 0.02, 0.14, 0.26, 0.38]):
    boxm(f"grip_rib_{i}", 0.46, 0.012, 0.03, grip, (0, 0.264, z), root)
boxm("rear_shroud", 0.6, 0.26, 0.42, body, (0, 0.3, -0.36), root, bev=0.06, seg=2, taper=(0.9, 0.86))
boxm("front_shroud", 0.5, 0.3, 0.26, body, (0, 0.33, 0.52), root, rot=(-0.35, 0, 0), bev=0.07, seg=2, taper=(0.78, 0.8))
boxm("front_bumper", 0.54, 0.06, 0.06, trim, (0, 0.18, 0.62), root, bev=0.02)
boxm("rear_bumper", 0.6, 0.06, 0.05, trim, (0, 0.18, -0.58), root, bev=0.02)
for s, side in ((1, "L"), (-1, "R")):
    cylm(f"headlight_{side}", 0.035, 0.03, lamp, (s * 0.15, 0.36, 0.635), root, rot=(math.pi / 2 - 0.35, 0, 0), seg=8)
    cylm(f"headlight_rim_{side}", 0.045, 0.02, chrome, (s * 0.15, 0.357, 0.627), root, rot=(math.pi / 2 - 0.35, 0, 0), seg=8)
boxm("rear_reflector", 0.42, 0.045, 0.02, refl, (0, 0.34, -0.575), root, bev=0.01)

# wheels: chamfered tyre, hub, and a mudguard arch over the top half
for x, z, tag in ((0.3, 0.44, "FL"), (-0.3, 0.44, "FR"), (0.3, -0.38, "RL"), (-0.3, -0.38, "RR")):
    cylm(f"tyre_{tag}", 0.12, 0.085, tyre, (x, 0.12, z), root, rot=AXLE, seg=12, bev=0.025)
    cylm(f"hub_{tag}", 0.06, 0.09, chrome, (x, 0.12, z), root, rot=AXLE, seg=8, bev=0.01)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=12, radius1=0.15, radius2=0.15, depth=0.1)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x > 0.03], context="VERTS")  # local -x is world up after AXLE
    g = obj(f"guard_{tag}", bm, body, root, T(x * 1.02, 0.12, z), AXLE)
    g.modifiers.new("Solid", "SOLIDIFY").thickness = 0.015

# seat
seatTop = 0.62
cylm("seat_post", 0.035, 0.22, chrome, (0, 0.43, -0.18), root, seg=8)
boxm("seat_cushion", 0.5, 0.09, 0.46, seat, (0, seatTop - 0.045, -0.16), root, bev=0.035, seg=2)
boxm("backrest", 0.48, 0.48, 0.09, seat, (0, seatTop + 0.22, -0.4), root, rot=(-0.12, 0, 0), bev=0.035, seg=2, taper=(0.92, 1))
boxm("headrest", 0.36, 0.1, 0.07, seat, (0, seatTop + 0.53, -0.44), root, rot=(-0.12, 0, 0), bev=0.03, seg=2)
for s, side in ((1, "L"), (-1, "R")):   # headrest posts
    cylm(f"headrest_post_{side}", 0.01, 0.09, chrome, (s * 0.1, seatTop + 0.47, -0.435), root, rot=(-0.12, 0, 0), seg=6)
boxm("seat_shell", 0.5, 0.5, 0.03, trim, (0, seatTop + 0.21, -0.455), root, rot=(-0.12, 0, 0), bev=0.012)
for s, side in ((1, "L"), (-1, "R")):
    boxm(f"armrest_{side}", 0.065, 0.05, 0.36, trim, (s * 0.29, seatTop + 0.17, -0.14), root, bev=0.02, seg=2)
    boxm(f"armrest_post_{side}", 0.03, 0.17, 0.03, chrome, (s * 0.29, seatTop + 0.08, -0.28), root)

# tiller (tilted towards the rider), console, handlebars, mirror, wire basket
till = bpy.data.objects.new("tiller", None); col.objects.link(till); till.parent = root
till.location = T(0, 0.36, 0.5); till.rotation_euler = (-0.5, 0, 0)
cylm("tiller_column", 0.04, 0.4, trim, (0, 0.2, 0), till, seg=8, r2=0.05)
boxm("console", 0.24, 0.1, 0.09, body, (0, 0.4, 0), till, bev=0.025, seg=2, taper=(0.9, 0.8))
boxm("console_screen", 0.12, 0.004, 0.05, screen, (0, 0.452, -0.005), till)
cylm("handlebar", 0.02, 0.5, trim, (0, 0.44, 0.02), till, rot=AXLE, seg=8)
for s, side in ((1, "L"), (-1, "R")):
    cylm(f"handgrip_{side}", 0.027, 0.1, grip, (s * 0.22, 0.44, 0.02), till, rot=AXLE, seg=8)
cylm("mirror_stalk", 0.008, 0.16, chrome, (0.2, 0.52, 0.01), till, rot=(0, -0.35, 0), seg=6)
mir = cylm("mirror", 0.05, 0.015, trim, (0.24, 0.6, 0.01), till, rot=(math.pi / 2, 0, 0), seg=10); mir.scale = (1.3, 1, 1)
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
bmesh.ops.scale(bm, vec=(0.36, 0.24, 0.2), verts=bm.verts)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z > 0.9], context="FACES")   # open top
bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=2, use_grid_fill=True)
bk = obj("basket", bm, wire, till, T(0, 0.22, 0.17))
wf = bk.modifiers.new("Wire", "WIREFRAME"); wf.thickness = 0.008; wf.use_even_offset = True

# flat shading everywhere (the engine re-flattens anyway; this keeps the .blend honest)
for o in col.all_objects:
    if o.type == "MESH":
        for p in o.data.polygons: p.use_smooth = False

os.makedirs(os.path.join(OUT, "src"), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "src", "scooter.blend"))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "scooter.glb"), export_format="GLB", export_apply=True, export_yup=True,
                          export_normals=False, export_texcoords=False)

dg = bpy.context.evaluated_depsgraph_get(); tris = 0
for o in col.all_objects:
    if o.type == "MESH":
        e = o.evaluated_get(dg); m = e.to_mesh(); m.calc_loop_triangles(); tris += len(m.loop_triangles); e.to_mesh_clear()
print(f"SCOOTER_OK objects={len(col.all_objects)} tris={tris}")
