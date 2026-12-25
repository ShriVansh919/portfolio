"""Step 3: pack the light pictures, and write the model for the site."""
from PIL import Image

from build import *
from prep import LOOSE, ONLY_RUNTIME

OUT = os.environ.get('OUT') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'room')
os.makedirs(OUT, exist_ok=True)
# These stay separate because the site moves them or lets people click them. The rest becomes one mesh.
ALONE = LOOSE + ('chair', 'bookcase', 'books', 'secretbook', 'lamp', 'lamp_head', 'sash_l', 'sash_r', 'curtain_l', 'curtain_r', 'plant', 'fan_head', 'tv', 'printer', 'postbox', 'chai', 'nook', 'plane')


def load(name):
    return np.load(f'{WORK}/light_{name}.npy').astype('f')


def fit(a, size):
    """Averages down by whole steps where it can."""
    n = a.shape[0]
    if n == size:
        return a
    if n % size == 0:
        k = n // size
        return a.reshape(size, k, size, k, 3).mean((1, 3))
    ch = [np.asarray(Image.fromarray(a[..., i]).resize((size, size), Image.LANCZOS)) for i in range(3)]
    return np.stack(ch, -1).clip(0)


def write(name, img, sizes, q, packed=False):
    """Square root keeps the dark tones. Three lamps packed in one picture need every colour in full, or they leak into each other."""
    for size, end in zip(sizes, ('', '-s')):
        x = Image.fromarray((fit(img, size).clip(0, 1) ** .5 * 255 + .5).astype('u1')[::-1])
        x.save(f'{OUT}/{name}{end}.avif', quality=q, speed=int(os.environ.get('SPEED', 3)), subsampling='4:4:4' if packed else '4:2:0')
        print('%s%s.avif %d px, %d KB' % (name, end, size, os.path.getsize(f'{OUT}/{name}{end}.avif') // 1024))
    x.save(f'{OUT}/{name}.jpg', quality=82, optimize=True, progressive=True, subsampling=0 if packed else 2)  # For browsers from before 2023


def lights():
    """Three colour channels for the soft daylight and the sun's bounce, one each for the small lamps."""
    lum = np.array([.3, .59, .11], 'f')
    scale = {}
    def norm(n, a, pc):
        s = float(np.percentile(a[np.load(f'{WORK}/mask_{n}.npy')], pc))
        scale[n] = round(s, 5)
        return a / s
    fill, sun = norm('fill', load('fill'), 99.9), norm('sun', load('sun'), 99.95)
    small = np.stack([norm(n, (load(n) @ lum)[..., None], pc)[..., 0] for n, pc in (('lamp', 99.8), ('strings', 99.9), ('neon', 99.9))], -1)
    write('fill', fill, (2048, 1280), 74)
    write('sun', sun, (1024, 768), 70)
    write('lamps', small, (1024, 768), 70, True)
    return scale


def probes(scale):
    """Light from six sides at a few places, for things that move."""
    names, out, lum = ['fill', 'sun', 'lamp', 'strings', 'neon'], [], np.array([.3, .59, .11])
    img = {n: load(n) for n in names}
    for i, p in enumerate(json.load(open(WORK + '/probes_at.json'))):
        me = bpy.data.objects['probe_%02d' % i].data
        uv, cube = me.uv_layers['light'].data, {}
        rows = []
        for f in me.polygons:
            q = sum((Vector(uv[l].uv) for l in f.loop_indices), Vector((0, 0))) / f.loop_total
            rows.append((f.normal.copy(), f.area, q.x, q.y))
        for n in names:
            sides = []
            for ax in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0)):  # The site's x, y, z, both ways
                w = [max(0, nm.dot(Vector(ax))) ** 2 * a for nm, a, _, _ in rows]
                size = img[n].shape[0]
                c = sum(np.asarray(img[n][min(size - 1, int(y * size)), min(size - 1, int(x * size))]) * k for k, (_, _, x, y) in zip(w, rows)) / sum(w)
                sides.append([round(float(v) / scale[n], 3) for v in (c if n in ('fill', 'sun') else [c @ lum])])
            cube[n] = sides
        out.append({'at': [round(p[0], 3), round(p[2], 3), round(-p[1], 3)], **cube})
    return out


def model():
    sc = bpy.context.scene
    for o in list(sc.objects):
        if o.name.startswith(('probe', 'fairy_glow')) or o.type != 'MESH' or o.name == 'joined':
            bpy.data.objects.remove(o)
    rest = [o for o in sc.objects if not (o.name in ALONE or o.get('parent') or o.name in ONLY_RUNTIME or o.name.startswith(('map_', 'glow', 'neon_', 'cat_')) and o.name != 'neon_mount')]
    print(len(rest), 'things joined into one:', ' '.join(o.name for o in rest))
    # Each keeps a number, so the site can still move them one by one while the room builds itself.
    groups = []
    print('heaviest:', ', '.join('%s %d' % (o.name, len(o.data.loops) // 3) for o in sorted(rest, key=lambda o: -len(o.data.loops))[:16]))
    for i, o in enumerate(rest):
        col = o.data.color_attributes['Col'].data
        v = np.zeros(len(col) * 4, 'f')
        col.foreach_get('color', v)
        v[3::4] = i / 255
        col.foreach_set('color', v)
        co = np.array([o.matrix_world @ v.co for v in o.data.vertices])
        lo, hi = co.min(0), co.max(0)
        groups.append([o.name, *[round(float(x), 3) for x in (lo[0], lo[2], -hi[1], hi[0], hi[2], -lo[1])]])
    d = json.load(open(OUT + '/room.json'))
    d['groups'] = groups
    json.dump(d, open(OUT + '/room.json', 'w'), separators=(',', ':'))
    bpy.ops.object.select_all(action='DESELECT')
    for o in rest:
        o.select_set(True)
    walls = bpy.data.objects['walls']
    bpy.context.view_layer.objects.active = walls
    bpy.ops.object.join()
    walls.name = 'static'
    m = bpy.data.materials.new('m')
    for o in sc.objects:
        o.data.materials.clear()
        o.data.materials.append(m)
        for k in list(o.keys()):
            del o[k]
        ca = o.data.color_attributes['Col']
        o.data.color_attributes.active_color = ca
        o.data.color_attributes.render_color_index = list(o.data.color_attributes).index(ca)
        for a in list(o.data.attributes):
            if a.name in ('src', 'pi', 'keepn'):
                o.data.attributes.remove(a)
    bpy.ops.export_scene.gltf(filepath=WORK + '/room.glb', export_format='GLB', export_materials='PLACEHOLDER', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_animations=False, export_skins=False, export_morph=False, export_apply=False, export_yup=True, export_attributes=False)
    print('room.glb %.1f MB' % (os.path.getsize(WORK + '/room.glb') / 1e6))


if __name__ == '__main__':
    bpy.ops.wm.open_mainfile(filepath=WORK + '/prep.blend')
    what = sys.argv[1:] or ['lights', 'model']
    if 'lights' in what:
        s = lights()
        json.dump({'scale': s, 'probes': probes(s), 'anchors': json.load(open(WORK + '/anchors.json')), 'nodes': json.load(open(WORK + '/nodes.json'))}, open(OUT + '/room.json', 'w'), separators=(',', ':'))
        print('room.json %d KB' % (os.path.getsize(OUT + '/room.json') // 1024))
    if 'model' in what:
        model()
