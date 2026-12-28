"""Builds kit.blend for marble_music: six instruments, a cat's-eye marble and (with the word `wall`) a backdrop.
Run: python make_kit.py out.blend [wall]      (Blender 5.0 as a Python module, or blender -b -P make_kit.py -- out.blend)

Axes of every instrument: X along it, +Y the side the marble lands on, +Z to the camera, -Z back to the wall.
The landing side is 0.12 from the origin (RT), the wall 0.62 behind it: the numbers blender_render.py works with."""
import math, sys
import bpy, bmesh
from mathutils import Matrix, Vector

RT, BACK = 0.12, -0.622
TAU = math.tau
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
COL = bpy.context.scene.collection


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c) + (1,)


# ---------- materials ----------
def deep(c):
    """the glow is a deeper version of the colour: AgX makes bright light pale"""
    m = max(c[:3]); return tuple(.9 * (v / m) ** 1.7 for v in c[:3]) + (1,)


def mat(name, col, rough=.3, metal=0., trans=0., coat=0., glow=False, ior=1.45, coat_rough=.03, spec=.5):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    c = lin(col)
    for k, v in {'Base Color': c, 'Roughness': rough, 'Metallic': metal, 'Transmission Weight': trans, 'Coat Weight': coat,
                 'Coat Roughness': coat_rough, 'IOR': ior, 'Specular IOR Level': spec,
                 # the renderer drives Emission Strength of every material: black keeps metal and rubber dark
                 'Emission Color': deep(c) if glow else (0, 0, 0, 1), 'Emission Strength': 0}.items():
        b.inputs[k].default_value = v
    m.diffuse_color = c
    m.metallic, m.roughness = metal, rough
    return m


def bump(m, scale, strength, dist=.004, detail=3):
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc, mp, no, bu = (nt.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise', 'Bump'))
    mp.inputs['Scale'].default_value = scale
    no.inputs['Scale'].default_value = 1; no.inputs['Detail'].default_value = detail
    bu.inputs['Strength'].default_value = strength; bu.inputs['Distance'].default_value = dist
    nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], no.inputs['Vector'])
    nt.links.new(no.outputs[0], bu.inputs['Height']); nt.links.new(bu.outputs[0], b.inputs['Normal'])
    for i, n in enumerate((tc, mp, no, bu)):
        n.location = (-900 + i * 200, -200)
    return m


def let_light_in(m, a=.12):
    """Glass that lets light straight through to what is inside it (no slow, grainy caustics)."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    lp, mx, mr = nt.nodes.new('ShaderNodeLightPath'), nt.nodes.new('ShaderNodeMath'), nt.nodes.new('ShaderNodeMapRange')
    mx.operation = 'MAXIMUM'
    nt.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); nt.links.new(lp.outputs['Is Diffuse Ray'], mx.inputs[1])
    nt.links.new(mx.outputs[0], mr.inputs['Value'])
    mr.inputs['To Min'].default_value = 1; mr.inputs['To Max'].default_value = a
    nt.links.new(mr.outputs[0], b.inputs['Alpha'])
    for i, n in enumerate((lp, mx, mr)):
        n.location = (-700 + i * 200, -500)
    return m


BRASS = mat('Brass', '#e0b060', .2, 1)
STEEL = mat('Steel', '#d3d6dc', .18, 1)
DARK = mat('Gunmetal', '#3a3d45', .32, 1)
RUBBER = mat('Rubber', '#17181b', .65)
BLACK = mat('Black lacquer', '#0f1014', .16, coat=1)
FELT = bump(mat('Felt', '#7c1f2b', .95, spec=.2), (90, 90, 90), .6)
CLEAR = let_light_in(mat('Clear glass', '#ffffff', .02, trans=1))


# ---------- shapes ----------
class Part:
    def __init__(s): s.bm = bmesh.new(); s.mats = []
    def mi(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def add(s, bm, m, M=None):
        """takes over a mesh with one material"""
        i = s.mi(m)
        if M is not None: bm.transform(M)
        if M is not None and M.determinant() < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        for f in bm.faces: f.material_index = i; f.smooth = True
        me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); s.bm.from_mesh(me); bpy.data.meshes.remove(me)
        return s
    def obj(s, name, parent=None, angle=38):
        me = bpy.data.meshes.new(name); s.bm.to_mesh(me); s.bm.free()
        for m in s.mats: me.materials.append(m)
        me.set_sharp_from_angle(angle=math.radians(angle))
        o = bpy.data.objects.new(name, me); COL.objects.link(o)
        w = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60
        dg = bpy.context.evaluated_depsgraph_get()
        new = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = new; bpy.data.meshes.remove(me); new.name = name
        if parent: o.parent = parent
        return o


T = Matrix.Translation
def R(deg, ax): return Matrix.Rotation(math.radians(deg), 4, ax)
Z2X, Z2Y = R(90, 'Y'), R(-90, 'X')          # turn something built along Z to X, or to Y


def lathe(pro, n=32, squash=None):
    """profile [(z, r)] turned around Z; r = 0 closes the end"""
    bm = bmesh.new(); rings = []
    for z, r in pro:
        rings.append([bm.verts.new((0, 0, z))] if r < 1e-6 else [bm.verts.new((r * math.cos(TAU * k / n), r * math.sin(TAU * k / n), z)) for k in range(n)])
    for a, b in zip(rings, rings[1:]):
        for k in range(n):
            q = [a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]]
            q = list(dict.fromkeys(q))
            if len(q) > 2: bm.faces.new(q)
    if len(rings[0]) > 1 and len(rings[-1]) > 1 and pro[0] != pro[-1]:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def arc(z0, r0, rad, a0, a1, n=4):
    return [(z0 + rad * math.sin(math.radians(a0 + (a1 - a0) * i / n)), r0 + rad * math.cos(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def rod(r, z0, z1, bev=.006, n=24):
    return lathe([(z0, 0)] + arc(z0 + bev, r - bev, bev, -90, 0, 3) + arc(z1 - bev, r - bev, bev, 0, 90, 3) + [(z1, 0)], n)


def band(ri, ro, w, bev=.006, n=40):
    """a ring around Z"""
    h = w / 2
    p = [(-h, ri)] + arc(-h + bev, ro - bev, bev, -90, 0, 3) + arc(h - bev, ro - bev, bev, 0, 90, 3) + [(h, ri), (-h, ri)]
    return lathe(p, n)


def box(x, y, z, bev=.01, seg=3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((x, y, z, 1)))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return bm


def slab(outline, h, bev=.01, seg=3):
    """a flat outline [(x, y)] made h thick around z = 0, its rims rounded"""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, -h / 2)) for x, y in outline])
    e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, h))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    rim = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
    bmesh.ops.bevel(bm, geom=rim, offset=bev, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return bm


def stadium(L, W, n=14, r=None):
    """rounded rectangle, r = W / 2 gives a capsule"""
    r = W / 2 if r is None else r; out = []
    for cx, cy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(n + 1):
            t = math.radians(a + 90 * k / n); q = (cx * (L / 2 - r) + r * math.cos(t), cy * (W / 2 - r) + r * math.sin(t))
            if not out or math.dist(out[-1], q) > 1e-5: out.append(q)
    if math.dist(out[0], out[-1]) < 1e-5: out.pop()
    return out


def pipe(pts, r, n=10, closed=False, caps=True):
    """a round wire through points"""
    bm = bmesh.new(); pts = [Vector(p) for p in pts]; N = len(pts); rings = []; up = None
    for i, p in enumerate(pts):
        a = pts[(i - 1) % N] if closed or i else p; b = pts[(i + 1) % N] if closed or i < N - 1 else p
        t = (b - a).normalized()
        if up is None: up = t.orthogonal().normalized()
        up = (up - t * up.dot(t)).normalized(); s = t.cross(up)
        rr = r(i / (N - 1)) if callable(r) else r
        rings.append([bm.verts.new(p + (up * math.cos(TAU * k / n) + s * math.sin(TAU * k / n)) * rr) for k in range(n)])
    for i in range(N if closed else N - 1):
        a, b = rings[i], rings[(i + 1) % N]
        for k in range(n): bm.faces.new([a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]])
    if caps and not closed: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def round_path(pts, rad, n=6):
    """corners of a path rounded"""
    P = [Vector(p) for p in pts]; out = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        u, v = (a - b).normalized(), (c - b).normalized(); s, e = b + u * rad, b + v * rad
        out += [s.lerp(b, t).lerp(b.lerp(e, t), t) for t in (k / n for k in range(n + 1))]
    return out + [P[-1]]


def screw(part, M, r=.02, m=DARK):
    """a round head with a six-sided hole, sitting on z = 0"""
    part.add(lathe([(0, r), (r * .45, r)] + arc(r * .45, r * .72, r * .28, 0, 90, 3) + [(r * .73, r * .5), (r * .3, r * .5), (r * .3, 0)], 18), m, M)


def flange(part, x, y, r=.085, m=STEEL, screws=3, rose=.036):
    """round plate on the wall with a rosette and screws"""
    M = T((x, y, BACK))
    part.add(lathe([(0, 0), (0, r), (.014, r)] + arc(.014, r - .014, .014, 0, 90, 4) + [(.028, rose + .02)] + arc(.044, rose, .016, -90, 90, 4)[1:] + [(.06, 0)], 40), m, M)
    for k in range(screws):
        a = TAU * (k + .25) / screws; screw(part, M @ T((math.cos(a) * r * .74, math.sin(a) * r * .74, .027)), r * .13)


# ---------- 1 glass tube chime ----------
def glass_tube(tone):
    p = Part(); p.mi(tone)
    p.add(lathe([(-.43, 0), (-.43, .05)] + arc(-.41, .046, .02, -60, 0, 3) + arc(.41, .046, .02, 0, 60, 3) + [(.43, .05), (.43, 0)], 32), tone, Z2X)
    p.add(lathe([(-.455, 0)] + arc(-.435, RT - .02, .02, -90, 0, 4) + arc(.435, RT - .02, .02, 0, 90, 4) + [(.455, 0)], 48), CLEAR, Z2X)
    n = 150; p.add(pipe([(-.4 + .8 * i / n, .088 * math.cos(TAU * 7 * i / n), .088 * math.sin(TAU * 7 * i / n)) for i in range(n + 1)], .0065, 6), BRASS)
    root = p.obj('INST_GlassTube')
    c = Part()
    for s in (-1, 1):
        # caps: sleeve, two ribs, a stepped end with a button
        M = Z2X if s > 0 else R(-90, 'Y')
        c.add(lathe([(.415, .1212), (.415, .128)] + arc(.421, .128, .006, -60, 0, 2) + [(.436, .134), (.438, .13), (.446, .13), (.448, .134)] + arc(.478, .118, .016, 0, 90, 4)
                    + [(.494, .07), (.494, .062)] + arc(.5, .05, .012, 0, 90, 3) + [(.512, 0)], 40), BRASS, M)
    c.obj('GlassTube_caps', root)
    m = Part()
    for x in (-.27, .27):
        m.add(band(.119, .127, .082, .003), RUBBER, T((x, 0, 0)) @ Z2X)
        m.add(band(.1262, .14, .056, .005), STEEL, T((x, 0, 0)) @ Z2X)
        m.add(box(.056, .06, .07, .008), STEEL, T((x, 0, -.155)))
        m.add(rod(.03, BACK + .03, -.18), STEEL, T((x, 0, 0)))
        m.add(band(.029, .042, .03, .006, 28), DARK, T((x, 0, -.215)))
        for s in (-1, 1): screw(m, T((x, s * .03, -.155)) @ R(-90 * s, 'X'), .014)
        flange(m, x, 0)
    m.obj('GlassTube_mounts', root)
    return root


# ---------- 2 xylophone bar ----------
def xylo(tone):
    L, W, H = 1.0, .27, .072
    top = [(-L / 2 + .012, RT), (L / 2 - .012, RT)]
    under = [(L / 2 - i / 30 * L, RT - H + .03 * max(0, 1 - ((L / 2 - i / 30 * L) / .33) ** 2)) for i in range(31)]
    pro = [(-L / 2, RT - .012)] + top + [(L / 2, RT - .012)] + under
    p = Part(); p.mi(tone)
    bm = slab(pro, W, .013, 3)
    p.add(bm, tone)
    walnut = bump(mat('Dark wood', '#3b2015', .35, coat=.7), (4, 60, 60), .35)
    for s in (-1, 1):                                      # inlaid bands near both ends, brass lines beside them
        for x, w, mm in ((.405, .05, walnut), (.374, .008, BRASS), (.436, .008, BRASS)):
            p.add(box(w, H + .004, W + .004, .0025, 1), mm, T((s * x, RT - H / 2, 0)))
    root = p.obj('INST_XylophoneBar', angle=30)
    m = Part()
    for x in (-.235, .235):
        m.add(box(.075, .022, .235, .009), FELT, T((x, RT - H - .003, 0)))
        m.add(slab([(-.024, -.022), (.024, -.022), (.024, .022), (-.024, .022)], .735, .006, 2), DARK, T((x, .012, -.2545)))
        m.add(rod(.036, 0, .02, .006), BRASS, T((x, .012, .112)))
        # pins beside the landing spot: felt washer, brass nut with a dome
        for z in (-.085, .085):
            m.add(rod(.026, 0, .008, .002, 20), FELT, T((x, RT, z)) @ Z2Y)
            m.add(lathe([(0, 0), (0, .02), (.008, .02), (.009, .0145)] + arc(.012, 0, .0145, 0, 90, 5)[1:], 6 * 3), BRASS, T((x, RT + .008, z)) @ Z2Y)
        m.add(slab(stadium(.1, .19, 6, .03), .03, .008, 3), DARK, T((x, .012, BACK + .015)))
        for y in (-.055, .079): screw(m, T((x, y, BACK + .03)), .013, STEEL)
    # resonator pipe under the bar
    m.add(lathe([(-.17, .04), (-.17, .05), (-.165, .054), (-.15, .054), (-.147, .05), (.147, .05), (.15, .054), (.165, .054), (.17, .05), (.17, .04), (.12, .04), (.12, 0)], 32), BRASS, T((0, -.055, 0)) @ Z2X)
    m.add(lathe([(-.17, .04), (-.1, .04), (-.1, 0)], 32), RUBBER, T((0, -.055, 0)) @ Z2X)
    m.add(box(.5, .02, .05, .006), DARK, T((0, .0, 0)))
    m.obj('XylophoneBar_mounts', root)
    return root


# ---------- 3 bell plate ----------
def bell_plate(tone):
    p = Part(); p.mi(tone)
    out = stadium(.96, .27, 10, .07); bm = bmesh.new(); rings = []
    def crown(f): return RT - .018 * f ** 2.6               # gently domed: highest where the marble lands
    fs = [0, .2, .4, .6, .78, .9, .97]
    c0 = bm.verts.new((0, 0, crown(0)))
    for f in fs[1:]: rings.append([bm.verts.new((x * f, y * f, crown(f))) for x, y in out])
    n = len(out)
    for k in range(n): bm.faces.new([c0, rings[0][k], rings[0][(k + 1) % n]])
    for a, b in zip(rings, rings[1:]):
        for k in range(n): bm.faces.new([a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]])
    low = [bm.verts.new((x * .97, y * .97, RT - .05)) for x, y in out]
    for k in range(n): bm.faces.new([rings[-1][k], low[k], low[(k + 1) % n], rings[-1][(k + 1) % n]])
    bm.faces.new(low[::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p.add(bm, tone, Z2Y)
    rim = Part.add
    p.add(pipe([(x, RT - .034, -y) for x, y in stadium(.955, .265, 10, .07)], .019, 10, closed=True), BRASS)
    for r in (.052, .1):                                    # engraved rings around the landing spot
        p.add(lathe([(-.004, r - .0045), (.0016, r - .002), (.0016, r + .002), (-.004, r + .0045), (-.004, r - .0045)], 40), BRASS, T((0, crown(r / .36), 0)) @ Z2Y @ Matrix.Diagonal((1.45, 1, 1, 1)))
    root = p.obj('INST_BellPlate')
    m = Part()
    for x in (-.33, .33):                                   # swan necks that come up through the plate
        m.add(pipe(round_path([(x, -.075, BACK + .03), (x, -.075, 0), (x, RT + .012, 0)], .075, 8), .021, 14), STEEL)
        for y, mm, r in ((RT - .062, RUBBER, .042), (RT - .002, RUBBER, .042)): m.add(rod(r, 0, .013, .004), mm, T((x, y - .004, 0)) @ Z2Y)
        m.add(lathe([(0, 0), (0, .03), (.012, .03), (.014, .021)] + arc(.018, 0, .021, 0, 90, 5)[1:], 24), BRASS, T((x, RT + .008, 0)) @ Z2Y)
        flange(m, x, -.075, .078)
    # the bell itself, under the plate
    m.add(lathe([(0, .012), (0, .03), (-.012, .045), (-.035, .072), (-.075, .092), (-.115, .104), (-.135, .118), (-.142, .121), (-.146, .117), (-.138, .108), (-.11, .096), (-.07, .083), (-.03, .062), (-.012, .03), (-.012, .012), (0, .012)], 48), BRASS, T((0, RT - .055, 0)) @ Z2Y)
    m.add(rod(.013, -.1, -.0, .003, 14), STEEL, T((0, RT - .055, 0)) @ Z2Y)
    m.add(lathe([(-.022, 0)] + arc(0, 0, .022, -80, 80, 8) + [(.022, 0)], 20), DARK, T((0, RT - .055 - .118, 0)))
    m.obj('BellPlate_mounts', root)
    return root


# ---------- 4 drum pad ----------
def drum(tone):
    p = Part(); p.mi(tone); W, L = .285, .98
    def ring_loft(rows, m, cap0=True, cap1=True):
        bm = bmesh.new(); rr = [[bm.verts.new((x, y, z)) for x, y in stadium(L - 2 * i, W - 2 * i, 9, W / 2 - i)] for z, i in rows]; n = len(rr[0])
        for a, b in zip(rr, rr[1:]):
            for k in range(n): bm.faces.new([a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]])
        if cap0: bm.faces.new(rr[0][::-1])
        if cap1: bm.faces.new(rr[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); p2.add(bm, m, Z2Y)
    p2 = p
    ring_loft([(RT - .03, .024), (RT - .008, .024), (RT - .003, .027), (RT - .0005, .034), (RT, .05)], tone, cap0=False)      # the skin
    ring_loft([(-.02, .0055), (-.02, .0025), (.012, .0025), (.012, .0055)], tone, False, False)                               # light line around the shell
    root = p.obj('INST_DrumPad')
    p2 = Part()
    ring_loft([(-.095, .05), (-.095, .026), (-.09, .013), (-.075, .006), (.07, .006), (.082, .012)], BLACK, cap1=False)
    ring_loft([(RT - .012, .024), (RT - .001, .022), (RT + .005, .015), (RT + .005, .004), (RT - .001, -.003), (RT - .018, -.004), (RT - .024, -.001), (RT - .03, .008)], STEEL, False, False)  # hoop
    ring_loft([(-.066, .008), (-.066, .001), (-.052, .001), (-.052, .008)], STEEL, False, False)
    spots = [(x, s, 0) for x in (-.3, 0, .3) for s in (-1, 1)]
    for x, s, _ in spots:                                   # tension rods and lugs
        z = s * (W / 2 + .008)
        p2.add(box(.044, .06, .026, .008), STEEL, T((x, .01, z)))
        p2.add(rod(.0085, .03, RT - .012, .002, 12), STEEL, T((x, 0, z + s * .004)) @ Z2Y)
        p2.add(box(.034, .018, .03, .005, 2), STEEL, T((x, RT - .012, z)))
        p2.add(rod(.012, RT - .004, RT + .012, .003, 6), DARK, T((x, 0, z + s * .004)) @ Z2Y)
    p2.obj('DrumPad_shell', root)
    p2 = Part()                                             # one strong arm, a ball joint and a square plate
    p2.add(lathe([(-.075, 0)] + arc(0, 0, .075, -88, 88, 14) + [(.075, 0)], 32), STEEL, T((0, 0, -.235)))
    p2.add(rod(.05, -.2, -.13, .01, 28), DARK)
    p2.add(lathe([(BACK + .02, .066), (BACK + .06, .05), (-.31, .04), (-.3, .064), (-.268, .07), (-.262, .064), (-.262, 0)], 32), DARK)
    p2.add(rod(.013, -.09, .09, .004, 14), STEEL, T((0, 0, -.284)) @ Z2X)
    for s in (-1, 1): p2.add(rod(.026, 0, .02, .006, 8), BRASS, T((s * .075, 0, -.284)) @ R(90 * s, 'Y'))
    p2.add(slab(stadium(.27, .21, 6, .045), .032, .01, 3), STEEL, T((0, 0, BACK + .016)))
    for x in (-.1, .1):
        for y in (-.07, .07): screw(p2, T((x, y, BACK + .032)), .016)
    p2.obj('DrumPad_mounts', root)
    return root


# ---------- 5 tongue drum ----------
def tongue(tone):
    p = Part(); p.mi(tone); n, k = 56, 22
    A, B, TOP, LOW = .49, .142, RT, .1
    def pt(u, v, up=1, lift=0):
        """u, v in the oval plan (-1..1) -> point on the shell"""
        d = min(1, (abs(u) ** 2.6 + abs(v) ** 2.6) ** (1 / 2.6)); h = (1 - d ** 3.2) ** (1 / 2.2)
        return Vector((u * A, (TOP if up > 0 else -LOW) * h + (lift if up > 0 else -lift), v * B))
    for up in (1, -1):
        bm = bmesh.new(); rings = [[bm.verts.new(pt(0, 0, up))]]
        for i in range(1, 15):
            d = 1 - (1 - i / 14) ** 1.7; ring = []
            for j in range(n):
                a = TAU * j / n; c, s = math.cos(a), math.sin(a); q = (abs(c) ** 2.6 + abs(s) ** 2.6) ** (-1 / 2.6)
                ring.append(bm.verts.new(pt(c * q * d, s * q * d, up)))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for j in range(n): bm.faces.new(list(dict.fromkeys([a[j % len(a)], a[(j + 1) % len(a)], b[(j + 1) % n], b[j]])))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if sum(f.normal.y * up for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        p.add(bm, tone if up > 0 else DARK)
    root = p.obj('INST_TongueDrum', angle=60)
    m = Part()
    # the slots that cut out the tongues: long loops, open towards the middle line
    def slot(u0, u1, w, v0, turn=0):
        pts = []; r = w; dirn = 1 if u1 > u0 else -1; Lu = abs(u1 - u0)
        prof = [(0, -r)] + [(i / 8 * (Lu - r * B / A), -r) for i in range(1, 9)] + [(Lu - r * B / A + r * B / A * math.sin(math.pi * t / 10), -r * math.cos(math.pi * t / 10)) for t in range(1, 10)] + [((8 - i) / 8 * (Lu - r * B / A), r) for i in range(9)]
        for a, b in prof: pts.append(pt(u0 + dirn * a, v0 + b, 1, -.0022))
        m.add(pipe(pts, .0062, 6), BLACK)
        q = pt(u0 + dirn * (Lu - r * .5), v0); return q
    slot(-.2, .2, .3, 0); 
    for s in (-1, 1):
        slot(s * .27, s * .63, .25, .33); slot(s * .27, s * .56, .23, -.36)
        slot(s * .68, s * .87, .22, -.02)
    ring = []
    for j in range(96):
        a = TAU * j / 96; c, s = math.cos(a), math.sin(a); q = (abs(c) ** 2.6 + abs(s) ** 2.6) ** (-1 / 2.6); ring.append((c * q * A * 1.004, 0, s * q * B * 1.012))
    m.add(pipe(ring, .0125, 10, closed=True), BRASS)
    m.obj('TongueDrum_trim', root)
    m = Part()
    for x in (-.26, .26):                                   # curved cradles with rubber pads
        cr = [(x, -.112 * math.cos(math.radians(a)) - .012, .165 * math.sin(math.radians(a))) for a in range(-72, 73, 9)]
        m.add(pipe(cr, .019, 12), DARK)
        for e in (cr[0], cr[-1]): m.add(lathe([(-.026, 0)] + arc(0, 0, .026, -85, 85, 8) + [(.026, 0)], 18), RUBBER, T(e))
        m.add(pipe(round_path([cr[2], (x, cr[2][1] - .012, -.3), (x, 0, -.4), (x, 0, BACK + .03)], .05, 6), .021, 14), DARK)
        flange(m, x, 0, .08, BRASS)
    m.obj('TongueDrum_mounts', root)
    return root


# ---------- 6 crystal bar ----------
def crystal(tone):
    p = Part(); p.mi(tone)
    def cut(ap, ends, turn, bev):
        bm = bmesh.new(); rings = []; q = ap / math.cos(math.pi / 6)
        for x, f in ends: rings.append([bm.verts.new((x, f * q * math.sin(TAU * k / 6 + turn(x)), f * q * math.cos(TAU * k / 6 + turn(x)))) for k in range(6)])
        for a, b in zip(rings, rings[1:]):
            for k in range(6): bm.faces.new([a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k]])
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, profile=.5, affect='EDGES')
        return bm
    Rr = RT / math.cos(math.pi / 6)
    p.add(cut(.074, [(-.41, .2)] + [(-.35 + .7 * i / 28, 1) for i in range(29)] + [(.41, .2)], lambda x: x * 3.2, 0), tone)      # the coloured heart, twisted
    p.add(cut(RT, [(-.5, .3), (-.385, 1), (.385, 1), (.5, .3)], lambda x: 0, .009), CLEAR)
    root = p.obj('INST_CrystalBar', angle=25)
    top = max(v.co.y for v in root.data.vertices); print('crystal top', round(top, 4))
    m = Part()
    for x in (-.25, .25):                                   # a gold collar that follows the six sides, with claws
        hexa = [Vector((0, (Rr + .009) * math.sin(TAU * k / 6), (Rr + .009) * math.cos(TAU * k / 6))) for k in range(6)]
        for s in (-1, 1): m.add(pipe([h + Vector((x + s * .033, 0, 0)) for h in round_hex(hexa)], .0095, 8, closed=True), BRASS)
        for h in hexa:
            m.add(pipe([h + Vector((x + d, 0, 0)) + h.normalized() * (.003 if abs(d) < .05 else -.004) for d in (-.062, -.05, -.02, .02, .05, .062)], lambda t: .0115 * (1 - .45 * abs(2 * t - 1) ** 3), 10), BRASS)
        m.add(lathe([(-.15, .05), (-.16, .055), (-.175, .05), (-.2, .03), (BACK + .03, .025)], 28), BRASS, T((x, 0, 0)))
        m.add(lathe([(-.122, .001), (-.122, .046), (-.15, .05), (-.16, .02)], 28), BRASS, T((x, 0, 0)))
        for z in (-.27, -.42): m.add(band(.024, .036, .022, .006, 24), BRASS, T((x, 0, z)))
        flange(m, x, 0, .085, BRASS)
    m.obj('CrystalBar_mounts', root)
    return root


def round_hex(h, f=.16):
    out = []
    for i, p in enumerate(h):
        a, b = h[i - 1], h[(i + 1) % 6]; s, e = p.lerp(a, f), p.lerp(b, f)
        out += [s.lerp(p, t).lerp(p.lerp(e, t), t) for t in (0, .34, .67, 1)]
    return out


# ---------- marble ----------
def marble():
    p = Part(); r = .22; bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=56, v_segments=28, radius=r); p.add(bm, let_light_in(mat('Marble glass', '#f4fbff', 0, trans=1, ior=1.5), .1))
    ms = [mat('Marble ribbon ' + n, c, .25, coat=.6) for n, c in (('blue', '#0a3cff'), ('white', '#ffffff'), ('green', '#00b86a'))]
    for v, mi in enumerate((0, 1, 0, 2)):                   # twisted leaves that meet in the middle
        bm = bmesh.new(); N, Kk = 28, 6; grid = []
        for i in range(N + 1):
            s = -1 + 2 * i / N; w = .148 * (1 - abs(s) ** 2.2) ** .7 if abs(s) < 1 else 0; z = s * .172; tw = TAU * (v / 4 + .34 * s)
            row = []
            for j in range(Kk + 1):
                q = j / Kk; a = tw + .5 * q * q; row.append((w * q * math.cos(a), w * q * math.sin(a), z))
            grid.append(row)
        th = .011; V = {}
        for side in (-1, 1):
            for i in range(N + 1):
                for j in range(Kk + 1):
                    x, y, z = grid[i][j]; a = TAU * (v / 4 + .34 * (-1 + 2 * i / N)) + .5 * (j / Kk) ** 2 + math.pi / 2; t = side * th * (1 - .9 * (j / Kk) ** 3)
                    V[side, i, j] = bm.verts.new((x + math.cos(a) * t, y + math.sin(a) * t, z))
        for i in range(N):
            for j in range(Kk):
                for side in (-1, 1): bm.faces.new([V[side, i, j], V[side, i + 1, j], V[side, i + 1, j + 1], V[side, i, j + 1]])
            bm.faces.new([V[-1, i, Kk], V[-1, i + 1, Kk], V[1, i + 1, Kk], V[1, i, Kk]])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        p.add(bm, ms[mi], R(20, 'X') @ R(35, 'Y'))
    return p.obj('MARBLE', angle=60)


# ---------- wall ----------
def wall():
    bm = bmesh.new(); bm.faces.new([bm.verts.new(v) for v in ((-30, 0, -200), (30, 0, -200), (30, 0, 200), (-30, 0, 200))])      # normal to -Y
    m = mat('Wall', '#2c4a52', .7); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    N = lambda k: nt.nodes.new('ShaderNode' + k); L = nt.links.new
    tc, mp, br, n1, n2, ra, bu, b2 = N('TexCoord'), N('Mapping'), N('TexBrick'), N('TexNoise'), N('TexNoise'), N('ValToRGB'), N('Bump'), N('Bump')
    mp.inputs['Rotation'].default_value = (math.pi / 2, 0, 0)                 # the picture lies in the X-Z plane
    L(tc.outputs['Object'], mp.inputs[0])
    br.offset = .5; br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = 2.4; br.inputs['Row Height'].default_value = 1.6
    br.inputs['Mortar Size'].default_value = .014; br.inputs['Mortar Smooth'].default_value = .6
    br.inputs['Color1'].default_value = lin('#2f525b'); br.inputs['Color2'].default_value = lin('#294750'); br.inputs['Mortar'].default_value = lin('#152930')
    L(mp.outputs[0], br.inputs['Vector'])
    n1.inputs['Scale'].default_value = .9; n1.inputs['Detail'].default_value = 5; n2.inputs['Scale'].default_value = 45; n2.inputs['Detail'].default_value = 6
    for n in (n1, n2): L(tc.outputs['Object'], n.inputs['Vector'])
    ra.color_ramp.elements[0].position, ra.color_ramp.elements[0].color = .3, (.78, .78, .78, 1); ra.color_ramp.elements[1].position, ra.color_ramp.elements[1].color = .7, (1.12, 1.12, 1.12, 1)
    L(n1.outputs[0], ra.inputs[0])
    mx = N('Mix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    L(br.outputs['Color'], mx.inputs[6]); L(ra.outputs[0], mx.inputs[7]); L(mx.outputs[2], b.inputs['Base Color'])
    bu.invert = True; bu.inputs['Distance'].default_value = .02; bu.inputs['Strength'].default_value = .8; L(br.outputs[1], bu.inputs['Height'])
    b2.inputs['Distance'].default_value = .004; b2.inputs['Strength'].default_value = .35; L(n2.outputs[0], b2.inputs['Height']); L(bu.outputs[0], b2.inputs['Normal']); L(b2.outputs[0], b.inputs['Normal'])
    me = bpy.data.meshes.new('WALL'); bm.to_mesh(me); bm.free(); me.materials.append(m); o = bpy.data.objects.new('WALL', me); COL.objects.link(o); return o


TONES = [(glass_tube, 'Glass tube', '#00a2ff', dict(rough=.25, coat=.5)),
         (xylo, 'Xylophone bar', '#ff7a00', dict(rough=.3, coat=1, coat_rough=.06)),
         (bell_plate, 'Bell plate', '#ff1f57', dict(rough=.26, metal=.55, coat=1)),
         (drum, 'Drum pad', '#00cf78', dict(rough=.42, coat=.25, coat_rough=.25)),
         (tongue, 'Tongue drum', '#7a3dff', dict(rough=.3, metal=.7, coat=.6)),
         (crystal, 'Crystal bar', '#ffc400', dict(rough=.12, coat=1))]
roots = []
for i, (f, n, c, kw) in enumerate(TONES):
    t = mat('TONE ' + n, c, glow=True, **kw)
    if f is xylo: bump(t, (5, 70, 70), .12)
    o = f(t); o.location = (0, -1 - .7 * i, 0); roots.append(o)          # spread out for looking at; the renderer sets its own places
    assert o.data.materials[0] is t
mb = marble(); mb.location = (1.0, -1, 0)
if 'wall' in args: wall()
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.data.orphans_purge(do_recursive=True)
tot = 0
for o in COL.objects:
    tri = sum(len(p.vertices) - 2 for p in o.data.polygons); tot += len(o.data.polygons)
    v = [c.co for c in o.data.vertices]; print(f'{o.name:24} faces {len(o.data.polygons):6} tris {tri:6}', *(f'{min(c[k] for c in v):.3f}..{max(c[k] for c in v):.3f}' for k in range(3)), [m.name for m in o.data.materials])
print('faces in all', tot)
bpy.ops.wm.save_as_mainfile(filepath=args[0], compress=True)
