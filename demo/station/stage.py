"""The Blender side of the station: files, light, camera and saving."""
import json
import math
import time
from pathlib import Path

import bpy
import numpy
from mathutils import Matrix, Vector

FOLDER = Path(__file__).parent
CACHE = FOLDER / 'cache'
MEDIA = FOLDER.parent / 'media'

# Longest side of a render in pixels. Larger pictures are made of parts, because one render of a whole
# panorama needs 12 GB of memory. The parts overlap, and the edges fade into each other
PART = 1200
OVERLAP = 48

# three.js has the Y axis up, Blender the Z axis
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))

def to_blender(x, y, z):
    return Vector((x, -z, y))


def set_up_render():
    """The graphics chip does the work, so the computer stays usable."""
    scene = bpy.context.scene
    settings = bpy.context.preferences.addons['cycles'].preferences
    settings.compute_device_type = 'METAL'
    settings.get_devices()
    for device in settings.devices:
        device.use = device.type == 'METAL'
    scene.render.engine = 'CYCLES'
    cycles = scene.cycles
    cycles.device = 'GPU'
    cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = 0.02
    cycles.use_denoising = True
    cycles.denoiser = 'OPENIMAGEDENOISE'
    cycles.denoising_use_gpu = True
    cycles.max_bounces = 10
    cycles.diffuse_bounces = 5
    cycles.glossy_bounces = 4
    cycles.transparent_max_bounces = 12
    cycles.sample_clamp_indirect = 6
    cycles.caustics_reflective = False
    cycles.caustics_refractive = False
    scene.render.use_persistent_data = True
    scene.render.resolution_percentage = 100


def set_picture_look(is_thermal, exposure):
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Standard' if is_thermal else 'AgX'
    scene.view_settings.look = 'None' if is_thermal else 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0 if is_thermal else exposure


def set_sky(turn, strength):
    scene = bpy.context.scene
    world = scene.world or bpy.data.worlds.new('Sky')
    scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    nodes.clear()
    links = world.node_tree.links
    place = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Rotation'].default_value[2] = math.radians(turn)
    sky = nodes.new('ShaderNodeTexEnvironment')
    sky.image = bpy.data.images.load(str(CACHE / 'sky.hdr'), check_existing=True)
    background = nodes.new('ShaderNodeBackground')
    background.inputs['Strength'].default_value = strength
    output = nodes.new('ShaderNodeOutputWorld')
    links.new(place.outputs['Generated'], mapping.inputs[0])
    links.new(mapping.outputs[0], sky.inputs[0])
    links.new(sky.outputs[0], background.inputs[0])
    links.new(background.outputs[0], output.inputs[0])


def load_model(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    items = [item for item in bpy.data.objects if item not in before]
    # The importer adds a ball as a symbol for joints
    helpers = [item for item in items if item.type == 'MESH' and item.name.startswith('Icosphere')]
    for item in helpers:
        bpy.data.objects.remove(item)
    return [item for item in items if item not in helpers]


prototypes = {}


def add_prop(kind, position, rotation=(0, 0, 0), scale=1.0):
    """Every thing of the library is loaded once. The copies share the shape."""
    scene = bpy.context.scene
    if kind not in prototypes:
        items = load_model(CACHE / 'props' / kind / f'{kind}.gltf')
        for item in items:
            item.name = f'prop-{kind}'
        prototypes[kind] = items
        for item in items:
            item.hide_render = True
    pairs = {}
    holder = bpy.data.objects.new(f'place-{kind}', None)
    scene.collection.objects.link(holder)
    for item in prototypes[kind]:
        copy = item.copy()
        copy.hide_render = False
        scene.collection.objects.link(copy)
        pairs[item] = copy
    for item, copy in pairs.items():
        copy.parent = pairs.get(item.parent, holder)
        copy.matrix_parent_inverse = item.matrix_parent_inverse
    holder.location = to_blender(*position)
    x, y, z = (math.radians(angle) for angle in rotation)
    holder.rotation_euler = (x, -z, y)
    holder.scale = (scale,) * 3
    return holder


def place_camera(view):
    scene = bpy.context.scene
    camera = scene.camera
    if not camera:
        camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
        scene.collection.objects.link(camera)
        scene.camera = camera
    lens = camera.data
    matrix = view['matrix']
    camera.matrix_world = TO_BLENDER @ Matrix([[matrix[row + column * 4] for column in range(4)] for row in range(4)])
    lens.type = 'PANO' if view.get('kind') == 'pano' else 'PERSP'
    lens.clip_start = 0.02
    lens.clip_end = 1000
    lens.dof.use_dof = 'focus' in view
    if lens.type == 'PANO':
        lens.panorama_type = 'EQUIRECTANGULAR'
    else:
        lens.sensor_fit = 'VERTICAL'
        lens.angle_y = math.radians(view['fov'])
    if 'focus' in view:
        lens.dof.focus_distance = (camera.location - to_blender(*view['focus'])).length
        lens.dof.aperture_fstop = view['stop']


def split(length):
    """Ranges of pixels that cover the length, with the overlap on the inner edges."""
    count = math.ceil(length / PART)
    edges = [round(length * i / count) for i in range(count + 1)]
    return [(max(start - OVERLAP, 0), min(end + OVERLAP, length)) for start, end in zip(edges, edges[1:])]


def fade(start, end, length):
    weights = numpy.ones(end - start, numpy.float32)
    ramp = (numpy.arange(OVERLAP * 2, dtype=numpy.float32) + 0.5) / (OVERLAP * 2)
    if start > 0:
        weights[:OVERLAP * 2] = ramp
    if end < length:
        weights[-OVERLAP * 2:] = ramp[::-1]
    return weights


def render_parts(path, width, height, quality):
    render = bpy.context.scene.render
    part_path = CACHE / 'part.png'
    render.filepath = str(part_path)
    render.image_settings.file_format = 'PNG'
    render.use_border = render.use_crop_to_border = True
    picture = numpy.zeros((height, width, 4), numpy.float32)
    for bottom, top in split(height):
        for left, right in split(width):
            render.border_min_x, render.border_max_x = left / width, right / width
            render.border_min_y, render.border_max_y = bottom / height, top / height
            bpy.ops.render.render(write_still=True)
            part = bpy.data.images.load(str(part_path))
            if tuple(part.size) != (right - left, top - bottom):
                raise ValueError(f'The part has another size: {tuple(part.size)}')
            pixels = numpy.empty(len(part.pixels), numpy.float32)
            part.pixels.foreach_get(pixels)
            bpy.data.images.remove(part)
            weights = numpy.outer(fade(bottom, top, height), fade(left, right, width))
            picture[bottom:top, left:right] += pixels.reshape(top - bottom, right - left, 4) * weights[:, :, None]
    render.use_border = render.use_crop_to_border = False
    part_path.unlink()
    picture[:, :, 3] = 1
    result = bpy.data.images.new('result', width, height)
    result.pixels.foreach_set(picture.ravel())
    result.file_format = 'WEBP' if path.suffix == '.webp' else 'PNG'
    result.save(filepath=str(path), quality=quality)
    bpy.data.images.remove(result)


def save(path, view, samples, quality=88):
    scene = bpy.context.scene
    render = scene.render
    width, height = view['width'], view['height']
    render.resolution_x, render.resolution_y = width, height
    scene.cycles.samples = samples
    settings = render.image_settings
    settings.quality = quality
    path.parent.mkdir(parents=True, exist_ok=True)
    start = time.time()
    if max(width, height) > PART:
        render_parts(path, width, height, quality)
    else:
        settings.file_format = 'WEBP' if path.suffix == '.webp' else 'PNG'
        render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
    print(f'SAVED {path.relative_to(FOLDER.parent)} {time.time() - start:.1f} s', flush=True)


def build_scene():
    """Starts with an empty scene and returns the description of the station."""
    prototypes.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    set_up_render()
    return json.loads((CACHE / 'station.json').read_text())
