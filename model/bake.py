"""Step 2 of the light: paint how each lamp, the sky and the sun fall on the room, one picture per light.

Usage: bake.py <map size> <samples> [light ...]"""
import ctypes
import glob

from build import *
from prep import LOOSE, ONLY_RUNTIME

LIGHTS = ('fill', 'sun', 'lamp', 'strings', 'neon')
# Daylight: from the ground, from straight above, extra from the open side, and through the window.
LOW, HIGH, OPEN, WINDOW = (float(x) for x in os.environ.get('DAYLIGHT', '.34 .9 .55 45').split())


def denoiser():
    """Intel's light map denoiser, which ships inside Blender."""
    lib = ctypes.CDLL(glob.glob(sys.prefix + '/lib/python3*/site-packages/bpy/lib/libOpenImageDenoise.so.2')[0])
    P, S, I = ctypes.c_void_p, ctypes.c_size_t, ctypes.c_int
    for n, res, args in (('oidnNewDevice', P, [I]), ('oidnCommitDevice', None, [P]), ('oidnNewFilter', P, [P, ctypes.c_char_p]), ('oidnSetSharedFilterImage', None, [P, ctypes.c_char_p, P, I, S, S, S, S, S]),
                         ('oidnSetFilterBool', None, [P, ctypes.c_char_p, ctypes.c_bool]), ('oidnCommitFilter', None, [P]), ('oidnExecuteFilter', None, [P]), ('oidnGetDeviceError', I, [P, ctypes.POINTER(ctypes.c_char_p)])):
        f = getattr(lib, n)
        f.restype, f.argtypes = res, args
    dev = lib.oidnNewDevice(1)
    lib.oidnCommitDevice(dev)

    def run(img):
        img = np.ascontiguousarray(img, 'f')
        h, w, _ = img.shape
        for kind in (b'RTLightmap', b'RT'):
            out = np.zeros_like(img)
            f = lib.oidnNewFilter(dev, kind)
            if f:
                lib.oidnSetSharedFilterImage(f, b'color', img.ctypes.data, 3, w, h, 0, 0, 0)
                lib.oidnSetSharedFilterImage(f, b'output', out.ctypes.data, 3, w, h, 0, 0, 0)
                if kind == b'RT':
                    lib.oidnSetFilterBool(f, b'hdr', True)
                lib.oidnCommitFilter(f)
                lib.oidnExecuteFilter(f)
            msg = ctypes.c_char_p()
            if f and lib.oidnGetDeviceError(dev, ctypes.byref(msg)) == 0:
                run.kind = kind.decode()
                return out
        raise RuntimeError(msg.value)
    return run


def spread(img, mask):
    """Grows every island into the empty space around it, coarse to fine."""
    levels = [(img * mask[..., None], mask.astype('f'))]
    while min(levels[-1][1].shape) > 4:
        c, m = levels[-1]
        h, w = (m.shape[0] + 1) // 2 * 2, (m.shape[1] + 1) // 2 * 2
        c, m = np.pad(c, ((0, h - m.shape[0]), (0, w - m.shape[1]), (0, 0))), np.pad(m, ((0, h - m.shape[0]), (0, w - m.shape[1])))
        q = lambda a: a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]
        s = q(m)
        levels.append((q(c) / np.maximum(s, 1e-6)[..., None] * (s > 0)[..., None], (s > 0).astype('f')))
    out = levels[-1][0]
    for c, m in levels[-2::-1]:
        up = np.repeat(np.repeat(out, 2, 0), 2, 1)[:m.shape[0], :m.shape[1]]
        out = np.where(m[..., None] > 0, c, up)
    return out


def rays(objs, on):
    for o in objs:
        o.visible_diffuse = o.visible_shadow = o.visible_glossy = o.visible_transmission = on


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    return o


def setup(size):
    sc = bpy.context.scene
    for o in list(sc.objects):
        if o.name in ONLY_RUNTIME or o.name.startswith(('cat_body', 'cat_head', 'cat_eyes', 'cat_lids', 'cat_leg')):
            bpy.data.objects.remove(o)
    img = bpy.data.images.new('bake', size, size, alpha=True, float_buffer=True)
    def material(name, glow=False):
        m = bpy.data.materials.new(name)
        nt = m.node_tree
        nt.nodes.clear()
        new, link = nt.nodes.new, nt.links.new
        out = new('ShaderNodeOutputMaterial')
        if glow:
            e = new('ShaderNodeEmission')
            e.name = 'e'
            e.inputs['Strength'].default_value = 0
            d = new('ShaderNodeBsdfDiffuse')
            d.inputs['Color'].default_value = (.35, .3, .28, 1)
            a = new('ShaderNodeAddShader')
            link(e.outputs[0], a.inputs[0])
            link(d.outputs[0], a.inputs[1])
            link(a.outputs[0], out.inputs[0])
        else:
            at, x, d = new('ShaderNodeAttribute'), new('ShaderNodeVectorMath'), new('ShaderNodeBsdfDiffuse')
            at.attribute_name, x.operation = 'Col', 'MULTIPLY'
            for i in (0, 1):
                link(at.outputs['Color'], x.inputs[i])
            link(x.outputs[0], d.inputs['Color'])
            link(d.outputs[0], out.inputs[0])
        t = new('ShaderNodeTexImage')
        t.image = img
        nt.nodes.active = t
        return m
    plain, lit, still, loose, probe = material('plain'), {}, [], [], []
    for o in list(sc.objects):
        if o.type != 'MESH':
            continue
        o.data.materials.clear()
        n = o.name
        if n in ('map_screen', 'map_tv', 'map_phone') or n.startswith(('glow', 'neon_ship', 'neon_hire', 'fairy_glow')):
            lit[n] = material('lit_' + n, True)
            o.data.materials.append(lit[n])
            continue
        o.data.materials.append(plain)
        if not o['bake']:
            continue
        (probe if o.get('probe') else loose if n in LOOSE else still).append(o)
    for o in still + loose + probe:
        o.data.uv_layers.active = o.data.uv_layers['light']
        o.data.uv_layers['light'].active_render = True
    A, B, P = join(still, 'A'), join(loose, 'B'), join(probe, 'P')
    for o in (A, B, P):
        o.data.uv_layers.active = o.data.uv_layers['light']
    rays([P], False)
    # What keeps the sun out of everything but the window. It is only there for the sun.
    for name, at, size in (('roof', (24.4, 0, 5.32), (60, 60, .05)), ('behind', (24.4, 4.05, 0), (60, .05, 60))):
        bpy.ops.mesh.primitive_cube_add(size=1, location=at)
        o = bpy.context.object
        o.name, o.scale, o.hide_render = name, size, True
        m = bpy.data.materials.new(name)
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
        o.data.materials.append(m)
    # The world outside: bright above, dimmer towards the ground
    w = sc.world = bpy.data.worlds.new('w')
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc, sep, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = -.35, .8
    ramp.inputs['To Min'].default_value, ramp.inputs['To Max'].default_value = LOW, HIGH
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], ramp.inputs['Value'])
    # and brighter on the open side, so every shape has a light and a darker face
    side, add = nt.nodes.new('ShaderNodeVectorMath'), nt.nodes.new('ShaderNodeMath')
    side.operation, add.operation, add.use_clamp = 'DOT_PRODUCT', 'MULTIPLY_ADD', False
    side.inputs[1].default_value = Vector((-.5, -.75, .45)).normalized()
    pos = nt.nodes.new('ShaderNodeMath')
    pos.operation = 'MAXIMUM'
    nt.links.new(tc.outputs['Generated'], side.inputs[0])
    nt.links.new(side.outputs['Value'], pos.inputs[0])
    pos.inputs[1].default_value = 0
    nt.links.new(pos.outputs[0], add.inputs[0])
    add.inputs[1].default_value = OPEN
    nt.links.new(ramp.outputs[0], add.inputs[2])
    nt.links.new(add.outputs[0], bg.inputs['Color'])
    s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    s.data.angle = .02
    s.rotation_euler = shell.SUN.to_track_quat('Z', 'Y').to_euler()
    a = bpy.data.objects.new('sky', bpy.data.lights.new('sky', 'AREA'))
    a.data.shape, a.data.size, a.data.size_y = 'RECTANGLE', 2.5, 2.8
    a.location = (-5.5, .9, 2.9)
    a.rotation_euler = Vector((-1, 0, 0)).to_track_quat('Z', 'Y').to_euler()
    for o in (s, a):
        sc.collection.objects.link(o)
    return img, bg, s, a, lit, A, B, P


def main(size, spp, which):
    bpy.ops.wm.open_mainfile(filepath=WORK + '/prep.blend')
    gpu()
    sc = bpy.context.scene
    img, bg, sun, sky, lit, A, B, P = setup(size)
    b = sc.render.bake
    b.use_clear, b.margin, b.target = False, 0, 'IMAGE_TEXTURES'
    b.use_pass_color, b.use_pass_indirect = False, True
    c = sc.cycles
    c.samples, c.use_denoising, c.use_adaptive_sampling = spp, False, False
    c.max_bounces = c.diffuse_bounces = 6
    c.sample_clamp_indirect, c.use_light_tree = 8, True
    clean = denoiser()
    for name in which:
        t = time.time()
        bg.inputs['Strength'].default_value = 1 if name == 'fill' else 0
        sun.data.energy = math.pi if name == 'sun' else 0
        sky.data.energy = WINDOW if name == 'fill' else 0  # Daylight, and what comes in through the window
        glow = {'lamp': {'glow_lamp': 60, 'glow_shade': 5, 'map_screen': .6, 'map_tv': .6, 'map_phone': .4}, 'strings': {'fairy_glow': 58}, 'neon': {'neon_ship': 14}}.get(name, {})
        for n, m in lit.items():
            m.node_tree.nodes['e'].inputs['Strength'].default_value = glow.get(n, 0)
        b.use_pass_direct = name != 'sun'
        for o in ('roof', 'behind'):
            bpy.data.objects[o].hide_render = name != 'sun'
        img.pixels.foreach_set(np.zeros(size * size * 4, 'f'))
        for objs, loose in (((A, P), False), ((B,), True)):
            rays([B], loose)
            for o in objs:
                bpy.ops.object.select_all(action='DESELECT')
                o.select_set(True)
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'} | (set() if name == 'sun' else {'DIRECT'}), use_clear=False, margin=0)
        px = np.zeros(size * size * 4, 'f')
        img.pixels.foreach_get(px)
        px = px.reshape(size, size, 4)
        mask = px[..., 3] > .5
        t1 = time.time()
        full = spread(px[..., :3], mask)
        full = clean(full)
        full = spread(full, mask)
        np.save(f'{WORK}/light_{name}.npy', full.astype('float16'))
        np.save(f'{WORK}/mask_{name}.npy', mask)
        v = full[mask]
        print('%-8s baked %.0fs, cleaned %.0fs (%s), covered %.0f%%, mean %.3f, 99%% %.3f, max %.2f' % (name, t1 - t, time.time() - t1, clean.kind, mask.mean() * 100, v.mean(), np.percentile(v, 99), v.max()), flush=True)


if __name__ == '__main__':
    main(int(sys.argv[1]), int(sys.argv[2]), sys.argv[3:] or LIGHTS)
