"""
Renders Thrive's exercise animations in 3D.

Builds the coach (a muscular anime-style athlete, generated with the MPFB add-on: CC0 base mesh), poses it from the
joint positions that export-poses.ts writes, and renders each frame with a transparent background.

    blender -b --python render.py -- <poses.json> <out folder> [--only squat_back] [--frames 0,24,48] [--size 480]

Blender's world here: Z is up, the character faces -Y and its left side is +X. The 2D poses face right, so 2D x maps
to -Y, and the camera stands on the character's right, a little in front.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService

ARGS = sys.argv[sys.argv.index("--") + 1:]
POSES, OUT = ARGS[0], ARGS[1]


def opt(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


ONLY = opt("--only")
FRAMES = [int(f) for f in opt("--frames").split(",")] if opt("--frames") else None
SIZE = int(opt("--size", "480"))
AZIMUTH = float(opt("--azimuth", "32"))

# How each exercise uses the width the side view cannot show: foot and hand spacing (in hip and shoulder widths),
# how far the toes turn out, and which way the elbows point (out to the side, and back).
STYLE = {
    "squat_back": dict(stance=2.0, toe_out=22, grip=1.55, elbow=(0.5, 1.0), prop="barbell"),
    "pushup": dict(stance=0.8, toe_out=0, grip=1.2, elbow=(0.9, 1.0), prop=None, flat_hands=True),
    "pullup": dict(stance=0.7, toe_out=0, grip=1.35, elbow=(1.0, 0.25), prop="pullbar", hang=True, dangle=True),
}
MUSCLES = {
    "squat_back": (["quads", "glutes"], ["hamstrings", "back"]),
    "pushup": (["chest"], ["triceps", "shoulders"]),
    "pullup": (["back"], ["biceps"]),
}

SKIN = (0.87, 0.56, 0.38, 1)
SKIN_DARK = (0.56, 0.3, 0.2, 1)
SHORTS = (0.045, 0.055, 0.12, 1)
HAIR = (0.012, 0.01, 0.02, 1)
PRIMARY = (1.0, 0.04, 0.07, 1)
SECONDARY = (1.0, 0.3, 0.03, 1)


# ---------- The character ----------

def toon(name, base, shadow, highlight=False):
    """A cel-shaded material: lit and shadow tones with a hard edge, and (for skin) glowing worked muscles."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    diffuse = nt.nodes.new("ShaderNodeBsdfDiffuse")
    to_rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = shadow
    ramp.color_ramp.elements[1].position = 0.32
    ramp.color_ramp.elements[1].color = base
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(diffuse.outputs[0], to_rgb.inputs[0])
    nt.links.new(to_rgb.outputs[0], ramp.inputs[0])
    colour = ramp.outputs[0]
    if highlight:
        # Vertex colour "worked": red channel = main muscles, green = helpers. "glow" animates through the rep.
        attr = nt.nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "worked"
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(attr.outputs[0], sep.inputs[0])
        glow = nt.nodes.new("ShaderNodeValue")
        glow.name = glow.label = "glow"
        glow.outputs[0].default_value = 1.0
        for channel, tint in ((0, PRIMARY), (1, SECONDARY)):
            amount = nt.nodes.new("ShaderNodeMath")
            amount.operation = "MULTIPLY"
            nt.links.new(sep.outputs[channel], amount.inputs[0])
            nt.links.new(glow.outputs[0], amount.inputs[1])
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            nt.links.new(amount.outputs[0], mix.inputs[0])
            nt.links.new(colour, mix.inputs[6])
            mix.inputs[7].default_value = tint
            colour = mix.outputs[2]
    nt.links.new(colour, emit.inputs[0])
    nt.links.new(emit.outputs[0], out.inputs[0])
    return mat


def flat(name, colour):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs[0].default_value = colour
    nt.links.new(emit.outputs[0], out.inputs[0])
    return mat


def outline_material():
    mat = flat("Outline", (0.03, 0.012, 0.01, 1))
    mat.use_backface_culling = True
    return mat


def add_outline(obj, thickness):
    """An ink outline: a slightly larger, inside-out copy of the surface in black."""
    obj.data.materials.append(OUTLINE)
    mod = obj.modifiers.new("Outline", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 1
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = len(obj.data.materials) - 1


def build_character():
    macro = TargetService.get_default_macro_info_dict()
    macro.update(gender=1.0, age=0.5, muscle=1.0, weight=0.22, proportions=1.0, height=0.6)
    body = HumanService.create_human(scale=0.1, macro_detail_dict=macro, mask_helpers=True, detailed_helpers=False, extra_vertex_groups=True, feet_on_ground=False)
    TargetService.bake_targets(body)
    # The plain game rig: one bone per limb segment, which is all the poses need. (With feet_on_ground the add-on
    # builds its rigs a metre away from the mesh, so the body is left where it is made and placed by the poser.)
    rig = HumanService.add_builtin_rig(body, "game_engine")
    bpy.ops.object.select_all(action="DESELECT")

    # Keep only the body itself: the base mesh also carries helper geometry for fitting clothes.
    helpers = body.vertex_groups.get("HelperGeometry"), body.vertex_groups.get("JointCubes")
    drop = {g.index for g in helpers if g}
    names = {g.index: g.name for g in body.vertex_groups}
    mesh = body.data

    skin = toon("Skin", SKIN, SKIN_DARK, highlight=True)
    shorts = toon("Shorts", SHORTS, (0.015, 0.02, 0.05, 1))
    mesh.materials.clear()
    mesh.materials.append(skin)
    mesh.materials.append(shorts)

    bones = rig.data.bones
    hip_z = bones["thigh_l"].head_local.z
    knee_z = bones["calf_l"].head_local.z
    waist_z = hip_z + 0.105 * (bones["neck_01"].head_local.z - hip_z) + 0.07
    hem_z = hip_z - 0.42 * (hip_z - knee_z)
    arm_bones = ("clavicle", "upperarm", "lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky")

    def dominant(v):
        best, weight = "", 0.0
        for g in v.groups:
            n = names.get(g.group, "")
            if g.weight > weight and (n in bones):
                best, weight = n, g.weight
        return best

    owner = [dominant(v) for v in mesh.vertices]
    for poly in mesh.polygons:
        zs = [mesh.vertices[i].co.z for i in poly.vertices]
        z = sum(zs) / len(zs)
        on_arm = any(owner[i].startswith(arm_bones) for i in poly.vertices)
        poly.material_index = 1 if (hem_z < z < waist_z and not on_arm) else 0
        poly.use_smooth = True

    # Worked muscles, painted from where each vertex is and which bone moves it.
    worked = mesh.color_attributes.new("worked", "FLOAT_COLOR", "POINT")
    regions = muscle_regions(mesh, owner, bones)
    # The generated body is athletic rather than ripped: swell each muscle group outwards a little.
    bulk = dict(chest=0.02, shoulders=0.022, biceps=0.018, triceps=0.016, back=0.016, quads=0.018, hamstrings=0.01, calves=0.013, glutes=0.008)
    push = [sum(regions[m][i] * amount for m, amount in bulk.items()) for i in range(len(mesh.vertices))]
    for v in mesh.vertices:
        v.co += v.normal * min(push[v.index], 0.028)

    sub = body.modifiers.new("Smooth", "SUBSURF")
    sub.levels = sub.render_levels = 1
    add_outline(body, 0.0045)
    return body, rig, regions, worked, skin


def muscle_regions(mesh, owner, bones):
    """For every muscle group, how much each vertex belongs to it (0 to 1)."""
    hip_z = bones["thigh_l"].head_local.z
    knee_z = bones["calf_l"].head_local.z
    ankle_z = bones["foot_l"].head_local.z
    neck_z = bones["neck_01"].head_local.z
    sh = bones["upperarm_l"].head_local
    el = bones["lowerarm_l"].head_local
    half = abs(sh.x)
    out = {k: [0.0] * len(mesh.vertices) for k in ("quads", "hamstrings", "glutes", "calves", "chest", "back", "abs", "shoulders", "biceps", "triceps")}

    def band(x, lo, hi, soft):
        return max(0.0, min(1.0, (x - lo) / soft, (hi - x) / soft))

    for i, v in enumerate(mesh.vertices):
        o, co, n = owner[i], v.co, v.normal
        front, rear = max(0.0, -n.y * 1.6 + 0.25), max(0.0, n.y * 1.6 + 0.25)
        front, rear = min(1.0, front), min(1.0, rear)
        if o.startswith("thigh"):
            along = band(co.z, knee_z + 0.03, hip_z - 0.02, 0.05)
            out["quads"][i] = along * front
            out["hamstrings"][i] = along * rear * band(co.z, knee_z + 0.04, hip_z - 0.1, 0.05)
        if o.startswith(("pelvis", "thigh")):
            out["glutes"][i] = rear * band(co.z, hip_z - 0.13, hip_z + 0.11, 0.04)
        if o.startswith("calf"):
            out["calves"][i] = rear * band(co.z, ankle_z + 0.12, knee_z - 0.02, 0.05)
        if o.startswith(("spine", "pelvis", "clavicle", "neck")) or o == "":
            torso = (co.z - hip_z) / (neck_z - hip_z)
            inner = band(abs(co.x), -1, half * 0.98, 0.03)
            out["chest"][i] = front * band(torso, 0.6, 0.9, 0.05) * inner
            out["abs"][i] = front * band(torso, 0.08, 0.58, 0.05) * band(abs(co.x), -1, half * 0.55, 0.03)
            out["back"][i] = rear * band(torso, 0.25, 0.97, 0.06)
        if o.startswith(("upperarm", "clavicle")):
            # Along the arm from the shoulder joint (0) to the elbow (1).
            d = (el - sh)
            t = (Vector((abs(co.x), co.y, co.z)) - sh).dot(d) / d.length_squared
            out["shoulders"][i] = band(t, -0.45, 0.34, 0.1) * band(abs(co.x), half * 0.78, 9, 0.03)
            if o.startswith("upperarm"):
                out["biceps"][i] = front * band(t, 0.25, 0.98, 0.08)
                out["triceps"][i] = rear * band(t, 0.2, 0.98, 0.08)
    return out


def paint(mesh, regions, worked, primary, secondary):
    for i in range(len(mesh.vertices)):
        p = max([regions[m][i] for m in primary] or [0.0])
        s = max([regions[m][i] for m in secondary] or [0.0]) * (1 - p)
        worked.data[i].color = (p, s, 0, 1)


def build_head_details(rig, body):
    """Anime hair: a dark cap with spikes, on the head bone. Eyes and brows as inked shapes."""
    bones = rig.data.bones
    head = bones["head"]
    # Measure the head from the mesh: its top, its front and back, and the face surface at eye height.
    verts = [v.co for v in body.data.vertices]
    top = max(c.z for c in verts)
    skull = [c for c in verts if c.z > top - 0.17 and abs(c.x) < 0.12]
    front_y, back_y = min(c.y for c in skull), max(c.y for c in skull)
    eye_z = top - 0.122
    def surface(x, z):
        face = [c for c in verts if c.y < (front_y + back_y) / 2 and c.z > top - 0.25]
        return min(face, key=lambda c: (c.x - x) ** 2 + (c.z - z) ** 2).y
    eye_l, eye_r = Vector((0.032, surface(0.032, eye_z), eye_z)), Vector((-0.032, surface(-0.032, eye_z), eye_z))
    centre = Vector((0, (front_y + back_y) / 2 + 0.008, top - 0.105))
    radius = (back_y - front_y) / 2 * 0.98
    hair = toon("Hair", (0.06, 0.05, 0.09, 1), HAIR)
    parts = []

    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=radius, location=centre + Vector((0, 0.008, 0.012)))
    cap = bpy.context.object
    cap.scale = (0.86, 1.06, 1.0)
    parts.append(cap)
    # Cut the cap away over the face: delete what is in front of and below the hairline.
    bpy.ops.object.transform_apply(scale=True)
    hairline_z = eye_z + 0.055
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(cap.data)
    # Keep the cap off the face: nothing below the hairline in front of the ears, and nothing below the nape.
    doomed = [v for v in bm.verts if (v.co.z < hairline_z and v.co.y < centre.y + 0.005) or v.co.z < eye_z - 0.06]
    bmesh.ops.delete(bm, geom=doomed, context="VERTS")
    bm.to_mesh(cap.data)
    bm.free()

    def spike(direction, length, width, at=None):
        d = Vector(direction).normalized()
        base = (at or centre) + d * (radius * 0.72)
        bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=width, radius2=0, depth=length, location=base + d * (length / 2))
        cone = bpy.context.object
        cone.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        parts.append(cone)

    # Crown and back: a spray of spikes swept up and back.
    crown = [
        ((0, -0.55, 0.85), 0.11, 0.045), ((0.45, -0.35, 0.85), 0.1, 0.042), ((-0.45, -0.35, 0.85), 0.1, 0.042),
        ((0, 0.05, 1), 0.12, 0.05), ((0.55, 0.1, 0.85), 0.11, 0.045), ((-0.55, 0.1, 0.85), 0.11, 0.045),
        ((0, 0.6, 0.8), 0.12, 0.05), ((0.6, 0.55, 0.55), 0.11, 0.045), ((-0.6, 0.55, 0.55), 0.11, 0.045),
        ((0, 0.95, 0.3), 0.12, 0.05), ((0.75, 0.6, 0.05), 0.1, 0.042), ((-0.75, 0.6, 0.05), 0.1, 0.042),
        ((0.95, 0.1, 0.3), 0.09, 0.04), ((-0.95, 0.1, 0.3), 0.09, 0.04), ((0.35, 0.9, -0.2), 0.1, 0.042), ((-0.35, 0.9, -0.2), 0.1, 0.042),
        ((0, 0.9, -0.5), 0.09, 0.04),
    ]
    for d, length, width in crown:
        spike(d, length, width)
    # Fringe: spikes falling over the brow.
    for x, drop, length in ((0, 0.6, 0.05), (0.36, 0.55, 0.048), (-0.36, 0.55, 0.048), (0.68, 0.5, 0.05), (-0.68, 0.5, 0.05)):
        spike((x * 0.55, -1, -drop), length, 0.03, at=centre + Vector((x * 0.07, 0.0, 0.075)))

    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = cap
    bpy.ops.object.join()
    hair_obj = bpy.context.object
    hair_obj.name = "Hair"
    hair_obj.data.materials.clear()
    hair_obj.data.materials.append(hair)
    add_outline(hair_obj, 0.004)

    # Eyes: a sharp dark wedge with a pale iris glint, and a stern brow above each.
    ink = flat("Ink", (0.02, 0.012, 0.012, 1))
    white = flat("EyeWhite", (0.95, 0.95, 0.95, 1))
    iris = flat("Iris", (0.25, 0.85, 0.8, 1))
    face = []
    for eye, s in ((eye_l, 1), (eye_r, -1)):
        y = eye.y - 0.004

        def quad(pts, mat, lift):
            m = bpy.data.meshes.new("FacePart")
            m.from_pydata([Vector((eye.x + s * px * 1.25, surface(eye.x + s * px * 1.25, eye.z + pz * 1.4) - 0.0025 - lift, eye.z + pz * 1.4)) for px, pz in pts], [], [list(range(len(pts)))])
            o = bpy.data.objects.new("FacePart", m)
            bpy.context.collection.objects.link(o)
            m.materials.append(mat)
            face.append(o)

        quad([(-0.02, -0.006), (0.021, 0.004), (0.023, 0.014), (-0.018, 0.008)], white, 0.0)
        quad([(-0.006, -0.004), (0.008, 0.0), (0.008, 0.012), (-0.006, 0.01)], iris, 0.001)
        quad([(-0.002, 0.0), (0.004, 0.001), (0.004, 0.009), (-0.002, 0.008)], ink, 0.002)
        quad([(-0.022, 0.007), (0.024, 0.014), (0.026, 0.019), (-0.021, 0.012)], ink, 0.002)  # upper lid
        quad([(-0.024, 0.017), (0.026, 0.034), (0.027, 0.042), (-0.022, 0.026)], ink, 0.006)  # brow, angled down to the nose
    bpy.ops.object.select_all(action="DESELECT")
    for o in face:
        o.select_set(True)
    bpy.context.view_layer.objects.active = face[0]
    bpy.ops.object.join()
    face_obj = bpy.context.object
    face_obj.name = "Face"

    for o in (hair_obj, face_obj):
        o.parent = rig
        o.parent_type = "BONE"
        o.parent_bone = "head"
        # Parenting to a bone puts the object at the bone's tail: undo that so it stays where it was modelled.
        o.matrix_parent_inverse = (rig.matrix_world @ head.matrix_local @ Matrix.Translation((0, head.length, 0))).inverted()
    return hair_obj, face_obj


# ---------- Posing ----------

class Posed:
    """Places the rig for one frame of 2D joint positions, with IK so hands and feet land exactly."""

    def __init__(self, rig, body, style):
        self.rig, self.style = rig, style
        b = rig.data.bones
        self.hip_c = (b["thigh_l"].head_local + b["thigh_r"].head_local) / 2
        self.hip_half = abs(b["thigh_l"].head_local.x)
        self.sh = {"L": b["upperarm_l"].head_local.copy(), "R": b["upperarm_r"].head_local.copy()}
        self.ground = min(v.co.z for v in body.data.vertices)
        self.sh_half = abs(self.sh["L"].x)
        self.ankle_h = b["foot_l"].head_local.z - self.ground
        self.leg_len = (b["calf_l"].head_local - b["thigh_l"].head_local).length + (b["foot_l"].head_local - b["calf_l"].head_local).length
        self.arm_len = (b["lowerarm_l"].head_local - b["upperarm_l"].head_local).length + (b["hand_l"].head_local - b["lowerarm_l"].head_local).length
        self.s = self.leg_len / 39.0  # metres per 2D unit: the 2D figure's thigh and shin are 20 and 19 long
        self.torso_len = ((self.sh["L"] + self.sh["R"]) / 2 - self.hip_c).length
        self.empties = {}
        for side in "LR":
            for part in ("foot", "knee", "toe", "hand", "elbow", "palm"):
                e = bpy.data.objects.new(f"{part}.{side}", None)
                bpy.context.collection.objects.link(e)
                self.empties[part, side] = e
            pb = rig.pose.bones
            lr = side.lower()
            for end, target, pole in ((f"calf_{lr}", "foot", "knee"), (f"lowerarm_{lr}", "hand", "elbow")):
                ik = pb[end].constraints.new("IK")
                ik.name = "Reach"
                ik.target = self.empties[target, side]
                ik.pole_target = self.empties[pole, side]
                ik.chain_count = 2
                ik.iterations = 200
            track = pb[f"foot_{lr}"].constraints.new("DAMPED_TRACK")
            track.target = self.empties["toe", side]
            track.track_axis = "TRACK_Y"
            # For hands flat on the floor: the hand points at a spot ahead of it.
            flat_hand = pb[f"hand_{lr}"].constraints.new("DAMPED_TRACK")
            flat_hand.name = "Flat"
            flat_hand.target = self.empties["palm", side]
            flat_hand.track_axis = "TRACK_Y"
            flat_hand.influence = 0

    def world(self, p, x=0.0):
        """A 2D point (and a sideways offset in metres) in the 3D world."""
        return Vector((x, -(p[0] - 60) * self.s, (106 - p[1]) * self.s + self.ankle_h))

    def place(self, f, side_of_leg2="L"):
        st, s = self.style, self.s
        lean = math.radians(180 - math.degrees(math.atan2(f["shoulder"][0] - f["hip"][0], -(f["shoulder"][1] - f["hip"][1]))) % 360)
        # atan2 above gives 0 for straight up and +90 for leaning forward: that is the lean itself.
        lean = math.atan2(f["shoulder"][0] - f["hip"][0], -(f["shoulder"][1] - f["hip"][1]))
        root = self.world(f["hip"])
        legs = {"R": (f["knee"], f["ankle"], f["toe"])}
        far = f.get("leg2")
        legs["L"] = (far["knee"], far["ankle"], far["toe"]) if far else legs["R"]
        hands_fixed = st.get("hands_fixed", False)

        def matrix(at):
            return Matrix.Translation(at) @ Matrix.Rotation(lean, 4, "X") @ Matrix.Translation(-self.hip_c)

        feet, hands = {}, {}
        for side, sx in (("L", 1), ("R", -1)):
            feet[side] = self.world(legs[side][1], sx * self.hip_half * st["stance"])
            hands[side] = self.world(f["hand"], sx * self.sh_half * st["grip"])
            if st.get("hang"):
                # The fist wraps the bar, so the wrist sits a little below it, towards the shoulder.
                to_shoulder = (matrix(root) @ self.sh[side]) - hands[side]
                hands[side] = hands[side] + to_shoulder.normalized() * 0.075
        # The 3D body's proportions differ a little from the 2D figure's. Keep the contacts: shift the body so the
        # planted hands stay in reach, then the hips so planted feet do.
        start = root.copy()
        airborne = {k: bool(st.get("hang")) or (legs[k][2][1] < 105.5 and legs[k][1][1] < 104) for k in "LR"}
        for _ in range(3):
            m = matrix(root)
            if hands_fixed:
                over = max(((hands[k] - m @ self.sh[k]).length - self.arm_len * 0.985, k) for k in "LR")
                if over[0] > 0:
                    k = over[1]
                    root += (hands[k] - m @ self.sh[k]).normalized() * over[0]
                    root.x = 0
        # Feet that are off the floor belong to the body, so they travel with it.
        for k in "LR":
            if airborne[k]:
                feet[k] = feet[k] + (root - start)
        for _ in range(3):
            m = matrix(root)
            for k, sx in (("L", 1), ("R", -1)):
                hip = m @ Vector((sx * self.hip_half, self.hip_c.y, self.hip_c.z))
                gap = feet[k] - hip
                if gap.length > self.leg_len * 0.99:
                    if hands_fixed:
                        feet[k] = hip + gap.normalized() * self.leg_len * 0.99
                    else:
                        root += gap.normalized() * (gap.length - self.leg_len * 0.99)
                        root.x = 0
        m = matrix(root)
        self.rig.matrix_world = m
        dangle = bool(st.get("dangle"))
        if dangle:
            # Legs hanging under the bar: straight, together, a touch in front of the hips (a hollow body).
            for k, sx in (("L", 1), ("R", -1)):
                hip = m @ Vector((sx * self.hip_half, self.hip_c.y, self.hip_c.z))
                feet[k] = hip + Vector((-sx * self.hip_half * 0.25, -0.07, -self.leg_len * 0.985))

        toe_out = math.radians(st["toe_out"])
        for side, sx in (("L", 1), ("R", -1)):
            knee2, ankle2, toe2 = legs[side]
            hip = m @ Vector((sx * self.hip_half, self.hip_c.y, self.hip_c.z))
            foot = feet[side]
            self.empties["foot", side].location = foot
            # The knee tracks out over the toes.
            fwd = Vector((sx * math.sin(toe_out), -math.cos(toe_out), 0))
            knee_dir = self.world(knee2) - (self.world(f["hip"]) + self.world(ankle2)) / 2
            knee_dir.x = 0
            bend_dir = Vector((sx * math.sin(toe_out) * abs(knee_dir.y), knee_dir.y, knee_dir.z)) if knee_dir.length > 0.02 else fwd
            self.empties["knee", side].location = (hip + foot) / 2 + bend_dir.normalized() * 0.8
            toe_v = self.world(toe2) - self.world(ankle2)
            self.empties["toe", side].location = foot + Vector((sx * math.sin(toe_out) * abs(toe_v.y), toe_v.y * math.cos(toe_out), toe_v.z)).normalized() * 0.3
            if dangle:
                self.empties["knee", side].location = (hip + foot) / 2 + Vector((0, -0.8, 0))
                self.empties["toe", side].location = foot + Vector((0, -0.12, -0.28))  # toes pointed

            hand = hands[side]
            self.empties["hand", side].location = hand
            self.empties["palm", side].location = hand + Vector((sx * 0.03, -0.3, -0.04))
            self.rig.pose.bones[f"hand_{side.lower()}"].constraints["Flat"].influence = 1 if st.get("flat_hands") else 0
            shoulder = m @ self.sh[side]
            el = self.world(f["elbow"]) - (self.world(f["shoulder"]) + self.world(f["hand"])) / 2
            el.x = 0
            if el.length < 0.02:
                el = Vector((0, 1, -0.3))
            out_amt, back_amt = st["elbow"]
            pole = Vector((sx * out_amt * max(el.length, 0.1) * 1.2, el.y * back_amt, el.z * back_amt))
            self.empties["elbow", side].location = (shoulder + hand) / 2 + pole.normalized() * 0.8

        # The head: tip it by the pose's head tilt relative to the torso.
        head2 = math.atan2(f["headC"][0] - f["neck"][0], -(f["headC"][1] - f["neck"][1]))
        tilt = head2 - lean
        pb = self.rig.pose.bones
        for name, share in (("neck_01", 0.5), ("head", 0.5)):
            pb[name].rotation_mode = "XYZ"
            pb[name].rotation_euler = (tilt * share * HEAD_SIGN, 0, 0)

    def calibrate(self, f):
        """Finds the pole angle that sends each knee and elbow towards its pole target."""
        self.place(f)
        pb = self.rig.pose.bones
        for side in "LR":
            lr = side.lower()
            for end, joint, pole in ((f"calf_{lr}", f"calf_{lr}", "knee"), (f"lowerarm_{lr}", f"lowerarm_{lr}", "elbow")):
                ik = pb[end].constraints["Reach"]
                best = (1e9, 0)
                for deg in range(-180, 180, 15):
                    ik.pole_angle = math.radians(deg)
                    bpy.context.view_layer.update()
                    at = self.rig.matrix_world @ pb[joint].head
                    d = (at - self.empties[pole, side].location).length
                    best = min(best, (d, deg))
                ik.pole_angle = math.radians(best[1])
        bpy.context.view_layer.update()


HEAD_SIGN = 1.0


def curl_fingers(rig, amount=1.1):
    axis, sign = opt("--finger", "X-")
    for b in rig.pose.bones:
        if b.name.startswith(("index", "middle", "ring", "pinky")):
            b.rotation_mode = "XYZ"
            turn = amount * (1 if sign == "+" else -1)
            b.rotation_euler = (turn, 0, 0) if axis == "X" else (0, 0, turn)


FINGER_SIGN = 1.0


# ---------- Scene ----------

def cylinder(a, b, radius, mat, name="Prop"):
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def build_barbell():
    """An Olympic bar with two plates a side, as one object whose own Z axis runs along the bar."""
    steel = toon("Steel", (0.55, 0.55, 0.6, 1), (0.22, 0.22, 0.27, 1))
    plate = toon("Plate", (0.09, 0.09, 0.11, 1), (0.03, 0.03, 0.04, 1))
    parts = []

    def tube(z0, z1, radius, mat):
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=radius, depth=abs(z1 - z0), location=(0, 0, (z0 + z1) / 2))
        o = bpy.context.object
        o.data.materials.append(mat)
        bpy.ops.object.shade_smooth()
        parts.append(o)

    tube(-1.1, 1.1, 0.014, steel)  # the bar
    for s in (-1, 1):
        tube(s * 0.655, s * 1.1, 0.025, steel)  # the sleeve the plates slide onto
        tube(s * 0.655, s * 0.675, 0.04, steel)  # its shoulder
        tube(s * 0.675, s * 0.715, 0.225, plate)
        tube(s * 0.72, s * 0.76, 0.225, plate)
        tube(s * 0.76, s * 0.8, 0.035, steel)  # the collar holding them on
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    bar = bpy.context.object
    bar.name = "Bar"
    add_outline(bar, 0.004)
    return bar


def build_pullbar(posed, y, z):
    steel = toon("Rig", (0.2, 0.2, 0.24, 1), (0.08, 0.08, 0.1, 1))
    w = 0.62
    bar = cylinder(Vector((-w, y, z)), Vector((w, y, z)), 0.016, steel, "PullBar")
    for sx in (-1, 1):
        post = cylinder(Vector((sx * w, y, 0)), Vector((sx * w, y, z + 0.06)), 0.03, steel, "Post")
        add_outline(post, 0.004)
        foot = cylinder(Vector((sx * w, y - 0.35, 0.02)), Vector((sx * w, y + 0.35, 0.02)), 0.03, steel, "Foot")
        add_outline(foot, 0.004)
    return bar


def setup_scene(posed):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("World")
    scene.world = world

    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 3.0
    scene.collection.objects.link(sun)
    az = math.radians(AZIMUTH)
    # Light from above, on the camera's side and a little ahead of the character.
    sun.rotation_euler = Vector((-0.9, -0.75, -1.0)).to_track_quat("Z", "Y").to_euler()
    sun.rotation_euler = (Vector((-0.55, -0.9, 1.0))).to_track_quat("Z", "Y").to_euler()

    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 120 * posed.s * float(opt("--zoom", "1"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    centre = Vector((0, float(opt("--lookY", "0")), float(opt("--lookZ", str((108 - 60) * posed.s)))))
    direction = Vector((-math.cos(az), -math.sin(az), 0.16))  # from the character towards the camera
    cam.location = centre + direction.normalized() * 8
    cam.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()

    # A soft contact shadow on the floor.
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=1, fill_type="NGON", location=(0, 0, 0.001))
    shadow = bpy.context.object
    shadow.name = "Shadow"
    mat = bpy.data.materials.new("Shadow")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    transparent = nt.nodes.new("ShaderNodeBsdfTransparent")
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs[0].default_value = (0, 0, 0, 1)
    mix = nt.nodes.new("ShaderNodeMixShader")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    grad = nt.nodes.new("ShaderNodeTexGradient")
    grad.gradient_type = "SPHERICAL"
    scale = nt.nodes.new("ShaderNodeMath")
    scale.operation = "MULTIPLY"
    scale.inputs[1].default_value = 0.3
    nt.links.new(coord.outputs["Object"], grad.inputs[0])
    nt.links.new(grad.outputs[0], scale.inputs[0])
    nt.links.new(scale.outputs[0], mix.inputs[0])
    nt.links.new(transparent.outputs[0], mix.inputs[1])
    nt.links.new(emit.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    mat.surface_render_method = "BLENDED"
    shadow.data.materials.append(mat)
    return shadow


def main():
    global OUTLINE
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUTLINE = outline_material()
    with open(POSES) as fh:
        motions = json.load(fh)
    body, rig, regions, worked, skin = build_character()
    build_head_details(rig, body)
    curl_fingers(rig)
    glow = skin.node_tree.nodes["glow"].outputs[0]

    first = True
    for name, motion in motions.items():
        if ONLY and name != ONLY:
            continue
        style = dict(STYLE[name])
        frames = motion["frames"]
        style["hands_fixed"] = name in ("pushup", "pullup")
        if first:
            posed = Posed(rig, body, style)
            shadow = setup_scene(posed)
            first = False
        posed.style = style
        curl_fingers(rig, 0.08 if style.get("flat_hands") else 1.1)
        paint(body.data, regions, worked, *MUSCLES[name])

        # Props for this exercise only.
        for o in [o for o in bpy.data.objects if o.name.startswith(("Bar", "Plate", "Collar", "PullBar", "Post", "Foot"))]:
            bpy.data.objects.remove(o, do_unlink=True)
        bar = None
        if style["prop"] == "barbell":
            bar = build_barbell()
        elif style["prop"] == "pullbar":
            h = posed.world(frames[0]["hand"])
            build_pullbar(posed, h.y, h.z)

        # The frame where the joints are bent the most is the safest one to aim the knees and elbows on.
        posed.calibrate(frames[len(frames) // 3])
        if "--debug" in ARGS:
            pbs = rig.pose.bones
            print("DBG bones", [b.name for b in rig.data.bones])
            print("DBG s", posed.s, "hip_c", tuple(posed.hip_c), "ground", posed.ground, "ankle_h", posed.ankle_h, "leg", posed.leg_len, "arm", posed.arm_len)
            print("DBG rig world", [tuple(round(x, 3) for x in row) for row in rig.matrix_world])
            for n in ("pelvis", "thigh_l", "calf_l", "foot_l", "upperarm_l", "lowerarm_l", "hand_l", "head"):
                print("DBG", n, tuple(round(x, 3) for x in (rig.matrix_world @ pbs[n].head)), "rest", tuple(round(x, 3) for x in rig.data.bones[n].head_local))
            for k, e in posed.empties.items():
                print("DBG empty", k, tuple(round(x, 3) for x in e.location))
            zs = [v.co.z for v in body.data.vertices]
            print("DBG mesh z", min(zs), max(zs), "body parent", body.parent, tuple(body.location), [m.type for m in body.modifiers])
        os.makedirs(os.path.join(OUT, name), exist_ok=True)
        todo = FRAMES if FRAMES is not None else range(len(frames))
        for i in todo:
            f = frames[i]
            posed.place(f)
            if "--debug" in ARGS:
                bpy.context.view_layer.update()
                pbs = rig.pose.bones
                r3 = lambda v: tuple(round(x, 3) for x in v)
                for k in "lr":
                    print("LEG", name, i, k, "hip", r3(rig.matrix_world @ pbs[f"thigh_{k}"].head), "knee", r3(rig.matrix_world @ pbs[f"calf_{k}"].head), "ankle", r3(rig.matrix_world @ pbs[f"foot_{k}"].head),
                          "target", r3(posed.empties["foot", k.upper()].location), "pole", r3(posed.empties["knee", k.upper()].location), "angle", round(math.degrees(pbs[f"calf_{k}"].constraints["Reach"].pole_angle)))
            if bar:
                # The bar runs through both fists: the middle of each palm, found from the posed hand.
                bpy.context.view_layer.update()
                pbs = rig.pose.bones
                palms = [rig.matrix_world @ ((pbs[f"hand_{k}"].head + pbs[f"middle_01_{k}"].head * 2) / 3) for k in "lr"]
                bar.location = (palms[0] + palms[1]) / 2
                across = palms[0] - palms[1]
                bar.rotation_euler = across.to_track_quat("Z", "Y").to_euler()
            # The glow follows the effort: strongest where the muscles are most loaded.
            glow.default_value = 0.55 + 0.45 * math.sin(math.pi * i / len(frames)) ** 2
            shadow.location = (0, rig.matrix_world.translation.y, 0.001)
            shadow.scale = (0.5, 0.75, 1)
            bpy.context.scene.render.filepath = os.path.join(OUT, name, f"{i:03d}.png")
            bpy.ops.render.render(write_still=True)
        print("RENDERED", name, len(list(todo)))
    if opt("--save"):
        bpy.ops.wm.save_as_mainfile(filepath=opt("--save"))


main()
