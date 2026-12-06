# Shared helpers for the Blender model scripts (scooter.py, corsa.py, audi.py ...).
# Everything is written in ENGINE axes (three.js: x, y up, z towards camera) and converted here, so numbers can be
# copied straight from the procedural props. Materials are named "<model>_<role>"; the engine keys on the role and
# re-makes each one as a flat-shaded Lambert in the same colour (web/engine/util/models.js).
import bpy, bmesh, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "assets", "models"))
AXLE_X = (0, math.pi / 2, 0)    # cylinder axis along engine x
AXLE_Z = (math.pi / 2, 0, 0)    # cylinder axis along engine z (car wheels)


def T(x, y, z): return Vector((x, -z, y))   # engine -> Blender


def reset():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    return bpy.context.scene.collection


class Kit:
    def __init__(self, prefix):
        self.prefix, self.col, self.mats = prefix, reset(), {}
        self.root = bpy.data.objects.new(prefix.capitalize(), None); self.col.objects.link(self.root)

    # materials -------------------------------------------------------------------------------------------------
    def mat(self, role, hexc):
        if role in self.mats: return self.mats[role]
        m = bpy.data.materials.new(f"{self.prefix}_{role}")
        h = hexc.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        lin = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
        m.use_nodes = True
        b = m.node_tree.nodes.get("Principled BSDF"); b.inputs["Base Color"].default_value = (*lin, 1); b.inputs["Roughness"].default_value = 0.9
        m.diffuse_color = (*lin, 1)
        self.mats[role] = m; return m

    # objects ---------------------------------------------------------------------------------------------------
    def obj(self, name, bm, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = False
        o = bpy.data.objects.new(name, me); o.data.materials.append(m)
        self.col.objects.link(o); o.parent = parent or self.root; o.location = loc; o.rotation_euler = rot
        return o

    @staticmethod
    def bevel(o, w, seg=1, angle=40):
        md = o.modifiers.new("Bevel", "BEVEL"); md.width = w; md.segments = seg
        md.limit_method = "ANGLE"; md.angle_limit = math.radians(angle); md.harden_normals = False
        return o

    def empty(self, name, pos, rot=(0, 0, 0), parent=None):
        e = bpy.data.objects.new(name, None); self.col.objects.link(e)
        e.parent = parent or self.root; e.location = T(*pos); e.rotation_euler = rot; return e

    def box(self, name, w, h, d, m, pos, parent=None, rot=(0, 0, 0), bev=0, seg=1, taper=None):
        """w, h, d along engine x, y (up), z. taper=(sx, sz) narrows the top face."""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
        if taper:
            for v in bm.verts:
                if v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
        o = self.obj(name, bm, m, parent, T(*pos), rot)
        if bev: self.bevel(o, bev, seg)
        return o

    def cyl(self, name, r, h, m, pos, parent=None, rot=(0, 0, 0), seg=12, r2=None, bev=0):
        """Axis along engine y unless rotated (AXLE_X / AXLE_Z). r2: radius at the bottom end."""
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r if r2 is None else r2, radius2=r, depth=h)
        o = self.obj(name, bm, m, parent, T(*pos), rot)
        if bev: self.bevel(o, bev, 1, 30)
        return o

    def prism(self, name, profile, z0, z1, m, zmap=None, bev=0, seg=1, angle=40):
        """Extrude a side profile [(x, y), ...] (engine x/y) across engine z from z0 to z1.
        zmap(z, y) -> z lets the sides lean in with height (a car's tumblehome)."""
        bm = bmesh.new()
        f = lambda z, y: zmap(z, y) if zmap else z
        a = [bm.verts.new(T(x, y, f(z0, y))) for x, y in profile]
        b = [bm.verts.new(T(x, y, f(z1, y))) for x, y in profile]
        bm.faces.new(a); bm.faces.new(list(reversed(b)))
        n = len(profile)
        for i in range(n):
            j = (i + 1) % n; bm.faces.new([a[i], a[j], b[j], b[i]])
        o = self.obj(name, bm, m)
        if bev: self.bevel(o, bev, seg, angle)
        return o

    def side_panel(self, name, profile, m, side, hw, t=0.006, out=0.004):
        """A thin plate on the car's flank (side=+1 camera side, -1 far side); hw(y) is the half-width at height y."""
        bm = bmesh.new()
        a = [bm.verts.new(T(x, y, side * (hw(y) + out - t))) for x, y in profile]
        b = [bm.verts.new(T(x, y, side * (hw(y) + out + t))) for x, y in profile]
        bm.faces.new(a); bm.faces.new(list(reversed(b)))
        for i in range(len(profile)):
            j = (i + 1) % len(profile); bm.faces.new([a[i], a[j], b[j], b[i]])
        return self.obj(name, bm, m)

    def slope_panel(self, name, p0, p1, m, hw, inset=0.06, shrink=0.03, out=0.006, t=0.006):
        """A thin plate on the profile segment p0 -> p1 across the car (windscreen, rear glass). Order the points
        front to back along the top so the plate sits outside the body; hw(y) is the half-width at height y."""
        (x0, y0), (x1, y1) = p0, p1
        d = Vector((x1 - x0, y1 - y0)); L = d.length; d.normalize()
        nx, ny = -d.y, d.x                                  # left normal of p0 -> p1 in the x/y plane
        pa = (x0 + d.x * shrink, y0 + d.y * shrink); pb = (x1 - d.x * shrink, y1 - d.y * shrink)
        bm = bmesh.new(); vs = []
        for k in (out - t, out + t):
            for (px, py) in (pa, pb):
                w = hw(py) - inset
                for s in (-1, 1):
                    vs.append(bm.verts.new(T(px + nx * k, py + ny * k, s * w)))
        bmesh.ops.convex_hull(bm, input=vs)
        return self.obj(name, bm, m)

    # output ----------------------------------------------------------------------------------------------------
    def export(self, name):
        os.makedirs(os.path.join(OUT, "src"), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "src", f"{name}.blend"))
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{name}.glb"), export_format="GLB", export_apply=True,
                                  export_yup=True, export_normals=False, export_texcoords=False)
        dg = bpy.context.evaluated_depsgraph_get(); tris = 0
        for o in self.col.all_objects:
            if o.type == "MESH":
                e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); tris += len(me.loop_triangles); e.to_mesh_clear()
        print(f"MODEL_OK {name} objects={len(self.col.all_objects)} tris={tris}")


def arch(cx, cy, r, steps=8):
    """Points of a wheel arch cut into a profile's bottom edge, rear to front (x decreasing)."""
    return [(cx + r * math.cos(math.pi * i / steps), cy + r * math.sin(math.pi * i / steps)) for i in range(steps + 1)]
