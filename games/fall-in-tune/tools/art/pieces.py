"""pieces.glb from the marble kit: python pieces.py <repo>/models/marble-kit/make_kit.py out.glb   (Blender 5.0 as a module)
Every piece becomes one mesh per material, with the shade of its corners and of the wall behind it in the vertex colours."""
import sys, os, math
src, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
import tempfile
sys.argv = ['x', os.path.join(tempfile.mkdtemp(), 'k.blend')]
exec(compile(open(src).read(), src, 'exec'))
from mathutils.bvhtree import BVHTree
import random

# the brass cup the marble falls out of; its mouth is at the origin, the wall behind it
c = Part(); r = .19
c.add(lathe([(-.02, r), (-.03, r + .012), (-.02, r + .026), (.02, r + .028), (.07, r + .02), (.3, r + .02), (.36, r + .05), (.5, r + .15), (.56, r + .2), (.575, r + .205), (.58, r + .195), (.57, r + .18), (.5, r + .13), (.36, r + .03), (.3, r), (-.02, r)], 56), BRASS, Z2Y)
for y in (.1, .24): c.add(lathe([(-.018, r + .018), (-.018, r + .034), (-.01, r + .042), (.01, r + .042), (.018, r + .034), (.018, r + .018)], 56), STEEL, T((0, y, 0)) @ Z2Y)
c.add(rod(.034, BACK + .03, -r - .01), STEEL, T((0, .17, 0)))
flange(c, 0, .17, .13)
c.obj('CHUTE')

random.seed(3); dirs = []
while len(dirs) < 56:
    v = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized(); dirs.append(v)
roots = [o for o in COL.objects if not o.parent]; keep = []
for root in roots:
    parts = [root] + list(root.children); bm = bmesh.new(); mats = []
    V, F = [], []
    for o in parts:
        k = len(V); V += [v.co.copy() for v in o.data.vertices]
        F += [[k + i for i in p.vertices] for p in o.data.polygons if not o.data.materials[p.material_index].name.startswith(('Clear', 'Marble glass'))]
    tree = BVHTree.FromPolygons(V, F); bpy.ops.object.select_all(action='DESELECT') if bpy.context.object else None
    for o in parts:
        me = o.data; me.calc_loop_triangles(); a = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); isM = root.name == 'MARBLE'
        for i, v in enumerate(me.vertices):
            n = v.normal; p = v.co + n * .004; hit = tot = 0
            for d in dirs:
                w = d.dot(n)
                if w <= .05: continue
                tot += w; q = tree.ray_cast(p, d, .32)
                if q[0] is not None: hit += w * (1 - .55 * q[3] / .32)
                elif not isM and d.z < 0 and (p.z - BACK) / -d.z < .3: hit += w * .7 * (1 - (p.z - BACK) / -d.z / .3)
            k = 1 - .92 * hit / max(tot, 1e-6); k = max(.12, k) ** 1.15; a.data[i].color = (k, k, k, 1)
        me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0
        o.parent = None; o.name = root.name.replace('INST_', '') + '|' + o.name; keep.append(o)
        o.location = (0, 0, 0)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_apply=False, export_texcoords=False, export_animations=False)
