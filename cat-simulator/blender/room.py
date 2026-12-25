"""Regenerate room.js lighting in a disposable Blender process.
blender -b --factory-startup --python-exit-code 1 -P blender/room.py -- public/skies/moonlit_golf/moonlit_golf_4k.hdr

Hemispheres adapted from marginsystems/threejs-game-rendering, MIT, © 2026 Margin Systems.
"""

from pathlib import Path
from base64 import b64encode
from hashlib import sha256
import sys
import math
import bpy
import numpy as np
from mathutils import Vector


def capture(grid):
    nx, ny, nz = grid["counts"]
    origin = grid["origin"]
    step = grid["spacing"]
    cols = min(256, nx * ny * nz * 6)
    rows = (nx * ny * nz * 6 + cols - 1) // cols
    scene = bpy.context.scene
    axes = [(1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0)]
    vertices, faces, uv = [], [], []
    corners = ((0, 0), (1, 0), (1, 1), (0, 1))
    offsets = []
    for axis in axes:
        n = Vector(axis)
        a = n.orthogonal().normalized()
        b = n.cross(a)
        offsets.append(
            [(n + a * (2 * u - 1) + b * (2 * v - 1)) * 0.001 for u, v in corners]
        )
    for z in range(nz):
        for y in range(ny):
            for x in range(nx):
                center = Vector(
                    (
                        origin[0] + x * step[0],
                        -origin[2] - z * step[2],
                        origin[1] + y * step[1],
                    )
                )
                for quad in offsets:
                    row, col = divmod(len(faces), cols)
                    first = len(vertices)
                    vertices.extend(center + v for v in quad)
                    faces.append(tuple(range(first, first + 4)))
                    uv.extend(((col + u) / cols, (row + v) / rows) for u, v in corners)
    mesh = bpy.data.meshes.new("Probe receivers")
    mesh.from_pydata(vertices, [], faces)
    layer = mesh.uv_layers.new()
    layer.data.foreach_set("uv", np.asarray(uv, "f").ravel())
    ob = bpy.data.objects.new("Room probes", mesh)
    scene.collection.objects.link(ob)
    for channel in ("diffuse", "glossy", "transmission", "shadow", "volume_scatter"):
        setattr(ob, "visible_" + channel, False)
    mat = bpy.data.materials.new("Probe white")
    mat.use_nodes = True
    mesh.materials.append(mat)
    tree = mat.node_tree
    image = bpy.data.images.new(
        "Probe faces", width=cols * 2, height=rows * 2, float_buffer=True
    )
    target = tree.nodes.new("ShaderNodeTexImage")
    target.image = image
    tree.nodes.active = target
    return bake(ob, image).reshape(rows, 2, cols, 2, 3).mean(axis=(1, 3)).reshape(-1, 3)[:len(faces)].reshape(-1, 6, 3)


def bake(ob, image):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    if "FINISHED" not in bpy.ops.object.bake(type="DIFFUSE", pass_filter={"INDIRECT"}, margin=0):
        raise RuntimeError("Cycles indirect capture failed")
    pixels = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(pixels)
    rgb = pixels.reshape(-1, 4)[:, :3]
    if not np.isfinite(rgb).all() or rgb.max() <= 0:
        raise ValueError(f"Invalid {image.name} samples")
    return np.maximum(rgb, 0)


def material(ob, color):
    mat = bpy.data.materials.new(ob.name)
    mat.use_nodes = True
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*color, 1)
    ob.data.materials.append(mat)
    return mat.node_tree


def box(x0, x1, y0, y1, z0, z1, color):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x1+x0)/2, -(z1+z0)/2, (y1+y0)/2))
    ob = bpy.context.object
    ob.scale = (x1-x0, z1-z0, y1-y0)
    material(ob, color)
    solids.append((x0, x1, y0, y1, z0, z1))


# Match the room envelope and main furniture from src/room.js. Mobile props, the tree,
# the cat and switchable light sources are deliberately excluded from indirect capture.
def room():
    wall = (.086, .166, .14)
    wood = (.22, .094, .038)
    trim = (.69, .61, .47)
    sofa = (.028, .091, .227)
    box(-3, .35, 0, 2.7, -2.76, -2.6, wall)
    box(1.65, 3, 0, 2.7, -2.76, -2.6, wall)
    box(.35, 1.65, 0, .76, -2.76, -2.6, wall)
    box(.35, 1.65, 2.2, 2.7, -2.76, -2.6, wall)
    box(-3.1, -3, 0, 2.7, -2.8, 2.7, wall)
    box(3, 3.1, 0, 2.7, -2.8, 2.7, wall)
    box(-3, 3, 0, 2.7, 2.6, 2.7, wall)
    box(-3.1, 3.1, 2.7, 2.8, -2.8, 2.7, (.148, .136, .107))
    for x, width in [(.675, .022), (1, .05), (1.325, .022)]:
        box(x-width/2, x+width/2, .76, 2.2, -2.668, -2.632, trim)
    for y in [1.235, 1.725]:
        box(.35, 1.65, y-.015, y+.015, -2.668, -2.632, trim)
    for x in [.08, 1.92]:
        box(x-.21, x+.21, .14, 2.34, -2.53, -2.47, (.108, .008, .006))
    box(.3, 1.72, .7, .74, -2.62, -2.32, trim)
    box(2.72, 3, 0, 2.7, -1.3, .3, (.25, .22, .17))
    box(2.4, 2.77, 1.12, 1.18, -1.42, .42, trim)
    box(-2.75, -1.98, .13, .43, .1, 1.8, sofa)
    box(-3, -2.68, 0, .84, -.02, 1.92, sofa)
    for z in [-.08, 1.78]:
        box(-2.95, -1.96, 0, .6, z, z+.2, sofa)
    box(.15, 1.35, .38, .42, -.42, .22, wood)
    for x in [.21, 1.29]:
        for z in [-.36, .16]:
            box(x-.025, x+.025, 0, .38, z-.025, z+.025, wood)
    box(2.2, 2.78, .55, .58, -2.4, -1.86, wood)
    box(-.55, 1.95, 0, .012, -.825, .925, (.17, .035, .019))

    bpy.ops.mesh.primitive_plane_add(size=1)
    floor = bpy.context.object
    floor.scale = (6, 5.2, 1)
    tree = material(floor, wood)
    image = bpy.data.images.new("Floor", width=256, height=256, float_buffer=True)
    target = tree.nodes.new("ShaderNodeTexImage")
    target.image = image
    tree.nodes.active = target
    return bake(floor, image).reshape(128, 2, 128, 2, 3).mean(axis=(1, 3))


def lighting(scene, panorama):
    bpy.ops.object.light_add(type="SUN")
    sun = bpy.context.object
    sun.data.energy = 1.5
    sun.data.color = tuple(((v / 255 + .055) / 1.055) ** 2.4 for v in (126, 166, 255))
    sun.rotation_euler = Vector((-1.95, -6.05, -4.7)).to_track_quat("-Z", "Y").to_euler()
    scene.world.use_nodes = True
    tree = scene.world.node_tree
    bg = tree.nodes["Background"]
    env = tree.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(panorama))
    coord = tree.nodes.new("ShaderNodeTexCoord")
    rotation = tree.nodes.new("ShaderNodeMapping")
    # Blender equirectangular U runs clockwise and Three world Z is Blender -Y.
    rotation.inputs["Rotation"].default_value[2] = math.atan2(-6.05,1.95) - math.tau * (2269.5 / 4096 - .5)
    rotation.inputs["Scale"].default_value[2] = math.tan((.5 - 556.5/2048) * math.pi) * math.hypot(6.05,1.95) / 4.7
    tree.links.new(coord.outputs["Generated"], rotation.inputs["Vector"])
    tree.links.new(rotation.outputs["Vector"], env.inputs["Vector"])
    tint = tree.nodes.new("ShaderNodeVectorMath")
    tint.operation = "MULTIPLY"
    tint.inputs[1].default_value = (.85, 1.5, 2.6)
    tree.links.new(env.outputs["Color"], tint.inputs[0])
    tree.links.new(tint.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1


def export(rgb, floor, solids, grid):
    # Fill opaque interiors from neighbouring air cells before filtering. This
    # keeps the sofa and mantel from darkening a cat sitting on their surface.
    shape = tuple(grid['counts'][::-1])
    z, y, x = np.indices(shape)
    xyz = np.stack([x,y,z], axis=-1) * grid['spacing'] + grid['origin']
    blocked = np.zeros(shape, dtype=bool)
    for box in np.asarray(solids):
        blocked |= ((xyz >= box[::2] - .002) & (xyz <= box[1::2] + .002)).all(axis=-1)
    incoming = rgb.reshape(*shape, 6, 3)
    incoming[blocked] = 0
    while blocked.any():
        padded = np.pad(incoming, [(1,1)]*3 + [(0,0)]*2)
        valid = np.pad((~blocked).astype('f'), 1)
        total, weights = 0, 0
        for axis in range(3):
            for sign in [-1,1]:
                total += np.roll(padded, sign, axis)[1:-1,1:-1,1:-1]
                weights += np.roll(valid, sign, axis)[1:-1,1:-1,1:-1]
        use = blocked & (weights > 0)
        if not use.any():
            raise ValueError("No probe outside solids")
        incoming[use] = total[use] / weights[use,None,None]
        blocked[use] = False

    # Convert absolute moon irradiance into a relative multiplier for the game's
    # live sky tint. The shoulder bounds extreme highlights beside the window.
    # Average neighbouring samples spatially to soften single-pixel Monte Carlo noise.
    def smooth(volume, axes):
        for axis in range(axes):
            padding = [(0, 0)] * volume.ndim
            padding[axis] = (1, 1)
            a = np.pad(volume, padding, mode='edge')
            center = np.arange(volume.shape[axis]) + 1
            volume = .5 * volume + .25 * (a.take(center-1, axis) + a.take(center+1, axis))
        return volume
    incoming = smooth(incoming, 3)
    floor = smooth(floor, 2)
    balance = incoming.mean(axis=(0,1,2,3))
    if np.any(balance <= 0):
        raise ValueError("Empty sky channel")
    def grade(a):
        return 3 * np.tanh(a / (3 * balance))
    rgb = grade(incoming.reshape(-1,6,3))
    delta = rgb[:,::2] - rgb[:,1::2]
    axis = delta @ np.array([.2126,.7152,.0722])
    strength = np.linalg.norm(axis, axis=1, keepdims=True)
    unit = axis / np.maximum(strength, 1e-8)
    color = np.maximum(0, (delta * unit[:,:,None]).sum(axis=1))
    hue = color / np.maximum(color.max(axis=1, keepdims=True), 1e-8)
    ambient = np.minimum(rgb[:,::2], rgb[:,1::2]).mean(axis=(1,2))
    direction = np.c_[unit * .5 + .5, strength / 5.2]
    energy = np.c_[hue, ambient / 3]
    atlas = np.c_[grade(floor).reshape(-1,3) / 3, np.ones(128*128)]
    packed = np.concatenate([direction, energy, atlas])
    if not np.isfinite(packed).all() or packed.min() < 0 or packed.max() > 1:
        raise ValueError(f"Invalid packed light: {packed.min()} ... {packed.max()}")
    data = b64encode(np.rint(packed*255).astype('uint8').tobytes()).decode('ascii')
    text = '// Generated by blender/room.py, Cycles 128 samples, 4 bounces, indirect only.\n'
    text += '// Moonlit Golf HDR SHA-256 ' + sha256(panorama.read_bytes()).hexdigest() + '\n'
    for name, values in grid.items():
        text += f'export const {name} = {values}\n'
    text += f"export const baked = '{data}'\n"
    Path(__file__).resolve().parents[1].joinpath("src/roomLight.js").write_text(text)
    print("Balance", balance, "ambient", np.percentile(ambient, [0,50,100]), "strength", np.percentile(strength,[0,50,100]))


solids = []
grid = {"counts": [25, 12, 23], "origin": [-2.94, .046, -2.53], "spacing": [.245, .236, .23]}
panorama = Path(sys.argv[sys.argv.index("--")+1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.world = bpy.data.worlds.new("Winter")
scene.render.engine = "CYCLES"
scene.cycles.samples = 128
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 4
scene.cycles.use_adaptive_sampling = False
scene.render.bake.use_selected_to_active = False
scene.render.bake.use_clear = True
lighting(scene, panorama)
floor = room()
rgb = capture(grid)
print("Irradiance", np.percentile(rgb, [0,25,50,75,99,100]), np.percentile(floor,[0,25,50,75,99,100]))
export(rgb, floor, solids, grid)
