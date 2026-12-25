"""Step 1 of the light: drop what nobody can see, then lay out one light map for everything."""
import multiprocessing as mp

from build import *
from mathutils.bvhtree import BVHTree

# These move, so they must not leave a shadow behind.
LOOSE = ('bat', 'mouse', 'pencil_a', 'pencil_b', 'ball', 'fan_blades', 'cat_sleep', 'duck', 'marker_0', 'marker_1', 'marker_2', 'marker_3', 'eraser', 'keys')
SWING = ('bookcase', 'books', 'map_spines', 'secretbook', 'map_secretspine')
ONLY_RUNTIME = ('map_view', 'map_glass_l', 'map_glass_r', 'map_sheet')
PROBES = [(4.84, -.38, 1.4), (-4.6, .36, 2.05), (-2.65, 2.9, 1.7), (2.1, 2.4, 2.1), (6.2, -2.6, 1.35), (-2.45, -3.0, 1.35), (-4.5, 1.0, 1.7),
          (-3.5, -1.0, .45), (-3.4, .9, .45), (-3.4, 2.1, .45), (-1.4, -1.1, .45), (-1.2, .9, .45), (-1.2, 2.1, .45), (-.4, -2.6, .45), (.6, -1.0, .45), (.7, .9, .45), (1.4, -3.4, .45), (4.4, -3.3, .45), (4.0, .5, .45), (4.9, 1.8, .45), (-3.6, -3.6, .45), (6.3, 1.5, .45), (1.0, 2.1, .45), (6.3, 4.0, 1.6)]


def eyes():
    """Places a visitor can look from."""
    rnd, out = random.Random(3), []
    for i in range(56):
        a, e = math.radians(rnd.uniform(-98, -2)), math.radians(rnd.uniform(2, 68))
        d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        out.append(Vector((1.0, -.4, 1.9)) + d * rnd.uniform(13, 26))
    for i in range(70):
        out.append(Vector((rnd.uniform(-3.4, 5.9), rnd.uniform(-5.5, 1.5), rnd.uniform(1.0, 5.0))))
    return out


def seen(job):
    k, n = job
    out = []
    for i in range(k, len(MID), n):
        c, nm = MID[i], NOR[i]
        ok = False
        side = (EYE - c) @ nm
        for e in np.nonzero(side > 1e-3)[0]:
            for p in PTS[i]:
                a = Vector(p + nm * .002)
                d = EYEV[e] - a
                if TREE.ray_cast(a, d.normalized(), d.length)[0] is None:
                    ok = True
                    break
            if ok:
                break
        if ok:
            out.append(i)
    return out


def cull():
    global MID, NOR, PTS, EYE, EYEV, TREE
    dg = bpy.context.evaluated_depsgraph_get()
    test, V, F = [], [], []
    for o in list(bpy.context.scene.objects):
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        o.modifiers.clear()
        o.data = me
        n = o.name
        if n in LOOSE or n in SWING or n in ONLY_RUNTIME or n.startswith(('cat_', 'glow', 'fairy_glow', 'sash', 'neon')):
            continue
        test.append(o)
    MID, NOR, PTS, own = [], [], [], []
    for oi, o in enumerate(test):
        M, base = o.matrix_world, len(V)
        co = [M @ v.co for v in o.data.vertices]
        V += co
        two = o.get('two') or o.name.startswith('curtain')
        for p in o.data.polygons:
            vs = [co[i] for i in p.vertices]
            F.append([i + base for i in p.vertices])
            c = sum(vs, Vector()) / len(vs)
            MID.append(c)
            NOR.append(p.normal)
            PTS.append([np.array(c)] + [np.array(c.lerp(v, .9)) for v in (vs[0], vs[len(vs) // 2])])
            own.append((oi, p.index, two))
    MID, NOR = np.array(MID), np.array(NOR)
    EYEV = eyes()
    EYE = np.array(EYEV)
    TREE = BVHTree.FromPolygons(V, F)
    with mp.get_context('fork').Pool(8) as pool:
        ok = set(i for part in pool.map(seen, [(k, 42) for k in range(42)], chunksize=1) for i in part)
    drop = {}
    for i, (oi, pi, two) in enumerate(own):
        if i not in ok and not two:
            drop.setdefault(oi, set()).add(pi)
    # Keep the neighbours of anything seen, so no edge opens up.
    gone = 0
    for oi, faces in drop.items():
        me = test[oi].data
        safe = set(v for p in me.polygons if p.index not in faces for v in p.vertices)
        faces = [i for i in faces if not any(v in safe for v in me.polygons[i].vertices)] if len(me.polygons) > 60 else list(faces)
        if not faces:
            continue
        nrm = np.zeros(len(me.loops) * 3, 'f')
        me.corner_normals.foreach_get('vector', nrm)
        a = me.attributes.new('keepn', 'FLOAT_VECTOR', 'CORNER')
        a.data.foreach_set('vector', nrm)
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.faces[i] for i in faces], context='FACES')
        bm.to_mesh(me)
        bm.free()
        gone += len(faces)
        nrm = np.zeros(len(me.loops) * 3, 'f')
        me.attributes['keepn'].data.foreach_get('vector', nrm)
        me.attributes.remove(me.attributes['keepn'])
        if len(me.loops):
            me.normals_split_custom_set(nrm.reshape(-1, 3))
    print('hidden faces removed', gone, 'of', len(MID))
    for o in test:
        if not len(o.data.polygons):
            print('  nothing left of', o.name)
            bpy.data.objects.remove(o)


WEIGHT = dict(floor=1.15, walls=.8, slab=.16, nook=.3, map_rug=1.1, fan_head=.5, fairy=.4, plant=.7, table=1.2, throw=.9, map_whiteboard=.9, rug=.5, keys=.55, books=.5, map_spines=.6, curtain_l=.7, curtain_r=.7, bookcase=.85, cat_sleep=1.3, quilt=1.1, stool=1.2, slippers=1.2, desk=1.15, printer=1.5, postbox=1.3, chair=1.15, samosas=1.3, notebook=.8)


def atlas():
    for i, p in enumerate(PROBES):
        k = Kit('probe_%02d' % i)
        k.ball(.1, (0, 0, 0), 'white', seg=12)
        k.done(at=p, probe=True)
    copies, names = [], []
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or not o['bake'] or o.name in ONLY_RUNTIME:
            continue
        c = o.copy()
        c.data = o.data.copy()
        n = len(c.data.polygons)
        c.data.attributes.new('src', 'INT', 'FACE').data.foreach_set('value', np.full(n, len(names), 'i'))
        c.data.attributes.new('pi', 'INT', 'FACE').data.foreach_set('value', np.arange(n, dtype='i'))
        names.append(o.name)
        copies.append(c)
    for c in copies:
        bpy.context.scene.collection.objects.link(c)
    bpy.ops.object.select_all(action='DESELECT')
    for c in copies:
        c.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = 'joined'
    me = j.data
    me.uv_layers.active = me.uv_layers['light']
    t = time.time()
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(64), island_margin=0, scale_to_bounds=False, correct_aspect=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    print('unwrapped %.1fs' % (time.time() - t))
    uv = np.zeros(len(me.loops) * 2, 'f')
    me.uv_layers['light'].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    src, pi = np.zeros(len(me.polygons), 'i'), np.zeros(len(me.polygons), 'i')
    me.attributes['src'].data.foreach_get('value', src)
    me.attributes['pi'].data.foreach_get('value', pi)
    total = np.zeros(len(me.polygons), 'i')
    me.polygons.foreach_get('loop_total', total)
    w = np.array([WEIGHT.get(n, .22 if n.startswith('probe') else 1) for n in names])[src]
    uv *= np.repeat(w, total)[:, None]
    me.uv_layers['light'].data.foreach_set('uv', uv.ravel())
    t = time.time()
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=.0008, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    me.uv_layers['light'].data.foreach_get('uv', x := np.zeros(len(me.loops) * 2, 'f'))
    uv = x.reshape(-1, 2)
    print('packed %.1fs' % (time.time() - t), 'range', uv.min(), uv.max())
    # How well is the map used, and how fine is it?
    start = np.zeros(len(me.polygons), 'i')
    me.polygons.foreach_get('loop_start', start)
    area3 = np.zeros(len(me.polygons), 'f')
    me.polygons.foreach_get('area', area3)
    a2 = np.zeros(len(me.polygons))
    for i, (s, n) in enumerate(zip(start, total)):
        q = uv[s:s + n]
        a2[i] = abs(np.dot(q[:, 0], np.roll(q[:, 1], -1)) - np.dot(q[:, 1], np.roll(q[:, 0], -1))) / 2
    print('surface %.0f, map used %.0f%%, texels per unit at 3072: %.0f' % (area3.sum(), a2.sum() * 100, 3072 * (a2.sum() / area3.sum()) ** .5))
    for n in sorted(set(names), key=lambda n: -a2[src == names.index(n)].sum())[:16]:
        m = src == names.index(n)
        print('  %-14s %.1f%% of map, area %.0f' % (n, a2[m].sum() * 100, area3[m].sum()))
    # Hand the coordinates back to the real objects.
    order = np.argsort(src * 10_000_000 + pi, kind='stable')
    loops = [np.arange(start[i], start[i] + total[i]) for i in order]
    k = 0
    for si, n in enumerate(names):
        o = bpy.data.objects[n]
        c = len(o.data.polygons)
        o.data.uv_layers['light'].data.foreach_set('uv', uv[np.concatenate(loops[k:k + c])].ravel())
        k += c
    bpy.data.objects.remove(j)


if __name__ == '__main__':
    scene()
    t = time.time()
    cull()
    print('culled %.1fs' % (time.time() - t))
    stats()
    atlas()
    json.dump(shell.ANCHORS, open(WORK + '/anchors.json', 'w'))
    json.dump(PROBES, open(WORK + '/probes_at.json', 'w'))
    bpy.ops.wm.save_as_mainfile(filepath=WORK + '/prep.blend', compress=False)
