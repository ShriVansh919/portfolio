"""Builds the room. Usage: build.py [preview name x y z tx ty tz width]..."""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import cat
import furniture
import props
import shell

WORK = os.path.expanduser('~/.cache/portfolio-room-tools/work')
os.makedirs(WORK, exist_ok=True)


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    t = time.time()
    for part in (shell.shell, furniture.desk, furniture.chair, furniture.daybed, furniture.bookcase, furniture.tables, furniture.rug,
                 props.computer, props.boards, props.sideboard_things, props.cabinet_things, props.corner, props.floor_things, cat.cat):
        RND.seed(part.__name__)
        part()
    props.DECALS.done()
    json.dump(NODES, open(WORK + '/nodes.json', 'w'))
    print('built in %.1fs' % (time.time() - t))


def gpu():
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'GPU'


def stats():
    dg, rows = bpy.context.evaluated_depsgraph_get(), []
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            me = o.evaluated_get(dg).data
            rows.append((sum(len(p.vertices) - 2 for p in me.polygons), o.name))
    rows.sort(reverse=True)
    print('objects', len(rows), 'triangles', sum(r[0] for r in rows))
    print(', '.join('%s %d' % (n.replace('ship', 'sh.p'), t) for t, n in rows[:46]))


def looks():
    """Simple materials for a preview."""
    def material(name, colour):
        m = bpy.data.materials.new(name)
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value = .6
        a = nt.nodes.new('ShaderNodeAttribute')
        a.attribute_name = 'Col'
        x = nt.nodes.new('ShaderNodeVectorMath')
        x.operation = 'MULTIPLY'
        nt.links.new(a.outputs['Color'], x.inputs[0])
        nt.links.new(a.outputs['Color'], x.inputs[1])
        nt.links.new(x.outputs[0], b.inputs['Base Color'])
        if colour:
            nt.links.new(x.outputs[0], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = colour
        return m
    plain, glow = material('plain', 0), material('glow', 2.5)
    for o in bpy.context.scene.objects:
        o.data.materials.clear()
        o.data.materials.append(glow if o.name.startswith(('glow', 'neon', 'fairy_glow', 'mushroom', 'map_view')) else plain)


def preview(name, pos, to, wide, w=900, h=600, spp=32):
    sc = bpy.context.scene
    if 'cam' not in bpy.data.objects:
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        sc.collection.objects.link(c)
        sc.camera = c
        # The sun, but only as much of it as the window lets in
        s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'AREA'))
        s.data.shape, s.data.size, s.data.size_y, s.data.spread = 'RECTANGLE', 3.4, 3, math.radians(1.5)
        s.data.energy, s.data.color = 7 * 3.4 * 3, (1, .74, .46)
        s.location = Vector((shell.X0 - .3, (shell.WIN[0] + shell.WIN[1]) / 2, (shell.WIN[2] + shell.WIN[3]) / 2)) + shell.SUN * 2.4
        s.rotation_euler = shell.SUN.to_track_quat('Z', 'Y').to_euler()
        sc.collection.objects.link(s)
        wd = bpy.data.worlds.new('w')
        sc.world = wd
        wd.node_tree.nodes['Background'].inputs[0].default_value = (1, .86, .7, 1)
        wd.node_tree.nodes['Background'].inputs[1].default_value = .9
        for n in ('cat_body', 'cat_head', 'cat_eyes', 'cat_lids', 'cat_leg_fl', 'cat_leg_fr', 'cat_leg_bl', 'cat_leg_br'):
            o = bpy.data.objects[n]
            o.location = Euler((0, 0, math.radians(40))).to_matrix() @ o.location + Vector((-.1, .55, .0))
            o.rotation_euler = (0, 0, math.radians(40))
            if n == 'cat_lids':
                o.hide_render = True
        bpy.data.objects['map_glass_l'].hide_render = bpy.data.objects['map_glass_r'].hide_render = True
    c = sc.camera
    pos, to = Vector(pos), Vector(to)
    c.data.angle = math.radians(38)
    c.location = to + (pos - to).normalized() * (wide / 2 / math.tan(math.radians(19)))
    c.rotation_euler = (to - c.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.cycles.samples, sc.cycles.use_denoising = spp, True
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.filepath = f'{WORK}/{name}.jpg'
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(name, '%.1fs' % (time.time() - t))


if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == 'look':  # Only render the last build again.
        a = a[1:]
        bpy.ops.wm.open_mainfile(filepath=WORK + '/look.blend')
        gpu()
    else:
        scene()
        stats()
        gpu()
        looks()
        bpy.ops.wm.save_as_mainfile(filepath=WORK + '/look.blend', compress=False)
    while a:
        n, v, a = a[0], [float(x) for x in a[1:8]], a[8:]
        preview(n, v[:3], v[3:6], v[6])
