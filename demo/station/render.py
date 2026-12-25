"""
Renders the pictures of the demo. build.js starts it:
blender -b --factory-startup --python render.py -- <shot names>
A name like hall:1 renders only the second picture of the shot.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).parent))

import materials  # noqa: E402
import site_map  # noqa: E402
import stage  # noqa: E402
from stage import to_blender  # noqa: E402
from thermal import ThermalCamera  # noqa: E402


def add_lamps(props):
    """The lamps add warm light under the daylight."""
    scene = bpy.context.scene
    for prop in props:
        if prop['id'] != 'hanging_industrial_lamp':
            continue
        lamp = bpy.data.lights.new('lamp', 'SPOT')
        lamp.energy = 260
        lamp.color = (1.0, 0.86, 0.68)
        lamp.spot_size = math.radians(140)
        lamp.spot_blend = 0.8
        lamp.shadow_soft_size = 0.14
        item = bpy.data.objects.new('lamp', lamp)
        x, y, z = prop['position']
        item.location = to_blender(x, y - 1.35, z)
        scene.collection.objects.link(item)


def add_portals():
    """Tells the renderer where the daylight comes from."""
    scene = bpy.context.scene
    for item in [item for item in bpy.data.objects if item.type == 'MESH']:
        if not any(slot.material and slot.material.name.split('.')[0] == 'glass' for slot in item.material_slots):
            continue
        corners = [item.matrix_world @ Vector(corner) for corner in item.bound_box]
        center = sum(corners, Vector()) / 8
        normal = (item.matrix_world.to_3x3() @ item.data.polygons[0].normal).normalized()
        if normal.dot(Vector((2.5, 0, 2.5)) - center) < 0:
            normal = -normal
        light = bpy.data.lights.new('portal', 'AREA')
        light.shape = 'RECTANGLE'
        portal = bpy.data.objects.new('portal', light)
        portal.location = center + normal * 0.02
        portal.rotation_euler = normal.to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(portal)
        bpy.context.view_layer.update()
        local = [portal.matrix_world.inverted() @ corner for corner in corners]
        light.size = max(p.x for p in local) - min(p.x for p in local)
        light.size_y = max(p.y for p in local) - min(p.y for p in local)
        light.cycles.is_portal = True


def set_visible(names, is_visible):
    for item in bpy.data.objects:
        root = item
        while root:
            if root.name.split('.')[0] in names:
                item.hide_render = not is_visible
                break
            root = root.parent


rest = {}


def set_actors(frame):
    for name in frame['actors']:
        item = bpy.data.objects[name]
        rest.setdefault(name, (item.matrix_basis.copy(), item.hide_render))
    for name, (position, turn, is_visible) in frame['actors'].items():
        item = bpy.data.objects[name]
        item.location = to_blender(*position)
        shift = item.location - rest[name][0].translation
        for part in (item, *item.children_recursive):
            part['shift'] = tuple(shift)
            part.update_tag()
        x, y, z, w = turn
        item.rotation_mode = 'QUATERNION'
        item.rotation_quaternion = Quaternion((w, x, -z, y))
        set_visible({name}, is_visible)


def reset_actors():
    for name, (matrix, is_hidden) in rest.items():
        item = bpy.data.objects[name]
        item.matrix_basis = matrix
        for part in (item, *item.children_recursive):
            part['shift'] = (0.0, 0.0, 0.0)
        set_visible({name}, not is_hidden)
    rest.clear()


def build_hall(data):
    stage.load_model(stage.CACHE / 'station.glb')
    materials.dress()
    for prop in data['props']:
        stage.add_prop(prop['id'], prop['position'], prop.get('rotation', (0, 0, 0)), prop.get('scale', 1.0))
    add_lamps(data['props'])
    bpy.context.view_layer.update()
    add_portals()
    stage.set_sky(data['sky']['hall'], 1.0)


def render_shot(data, shot, scale=1.0, samples=None):
    """One picture, or a list of pictures with other things in view."""
    camera = ThermalCamera()
    for picture in shot['pictures']:
        set_visible(set(data['extras']), False)
        set_visible(set(picture.get('show', [])), True)
        set_visible(set(picture.get('hide', [])), False)
        materials.dress(picture.get('looks', {}))
        if 'frame' in picture:
            set_actors(picture['frame'])
        view = dict(picture['view'])
        view['width'], view['height'] = (round(view[side] * scale) for side in ('width', 'height'))
        stage.place_camera(view)
        peak = picture.get('peak')
        stage.set_picture_look(bool(peak), picture.get('exposure', data['exposure']['hall']))
        if peak:
            camera.turn_on(peak)
        path = (stage.CACHE if picture.get('isDraft') else stage.MEDIA) / picture['path']
        stage.save(path, view, samples or (24 if peak else shot['samples']), shot.get('quality', 86))
        if peak:
            camera.turn_off()
        reset_actors()
        materials.dress({name: name for name in picture.get('looks', {})})
        set_visible(set(picture.get('hide', [])), True)


if __name__ == '__main__':
    names = sys.argv[sys.argv.index('--') + 1:]
    if 'map' in names:
        site_map.render(stage.build_scene())
    shots = [name for name in names if name != 'map']
    if shots:
        data = stage.build_scene()
        build_hall(data)
        for name in shots:
            # The screens show pictures that this run may have changed
            materials.dress({name: name for name in materials.LOOKS if name.startswith('screen-')})
            kind, _, index = name.partition(':')
            shot = data['shots'][kind]
            pictures = [shot['pictures'][int(index)]] if index else shot['pictures']
            render_shot(data, {**shot, 'pictures': pictures})
