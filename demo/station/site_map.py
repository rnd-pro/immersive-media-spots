"""The whole waterworks from above. shots.js cuts the picture into map tiles."""
import bpy

import materials
import stage

# Pixels on one side. The tiles of the largest zoom use all of them
SIZE = 4096


def add_hall(place):
    """Without the ceiling, so the pumps are visible on the map."""
    hall = bpy.data.objects.new('hall', None)
    bpy.context.scene.collection.objects.link(hall)
    items = stage.load_model(stage.CACHE / 'station.glb')
    for item in items:
        if not item.parent:
            item.parent = hall
    x, z = place
    hall.location = stage.to_blender(x, 0.1, z)
    return items


def render(data, size=SIZE, samples=96):
    site = data['site']
    stage.load_model(stage.CACHE / 'site.glb')
    items = add_hall(site['hall'])
    materials.dress()
    hidden = {'ceiling', *data['extras']}
    for item in items:
        root = item
        while root:
            if root.name.split('.')[0] in hidden:
                item.hide_render = True
            root = root.parent
    # From this height nobody sees finer pictures on the surfaces
    bpy.context.scene.render.use_simplify = True
    bpy.context.scene.cycles.texture_limit_render = '1024'
    bpy.context.scene.render.use_persistent_data = False
    # The trees need so much memory that the graphics chip has no room for the denoiser
    bpy.context.scene.cycles.denoising_use_gpu = False
    for tree in site['trees']:
        stage.add_prop(site['tree'], (tree['x'], 0, tree['z']), (0, tree['turn'], 0), tree['size'])
    stage.set_sky(data['sky']['site'], 1.0)
    stage.set_picture_look(False, data['exposure']['site'])
    lens = bpy.data.cameras.new('camera')
    lens.type = 'ORTHO'
    lens.ortho_scale = site['size']
    lens.clip_end = 200
    camera = bpy.data.objects.new('camera', lens)
    bpy.context.scene.collection.objects.link(camera)
    bpy.context.scene.camera = camera
    camera.location = (0, 0, 100)
    stage.save(stage.CACHE / 'site.png', {
        'width': size,
        'height': size,
    }, samples)
