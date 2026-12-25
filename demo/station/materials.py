"""The look of every surface of the station. The names come from surfaces.js."""
from pathlib import Path

import bpy

CACHE = Path(__file__).parent / 'cache'
MEDIA = Path(__file__).parent.parent / 'media'


class Nodes:
    """Short names for the nodes of one material."""

    def __init__(self, material):
        material.use_nodes = True
        self.tree = material.node_tree
        self.tree.nodes.clear()
        self.output = self.add('ShaderNodeOutputMaterial')

    def add(self, kind, settings=None, **inputs):
        node = self.tree.nodes.new(kind)
        for name, value in (settings or {}).items():
            setattr(node, name, value)
        for name, value in inputs.items():
            self.set(node.inputs[name.replace('_', ' ')], value)
        return node

    def set(self, socket, value):
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        elif isinstance(value, (tuple, list)) and len(value) == 3 and socket.type == 'RGBA':
            socket.default_value = (*value, 1)
        else:
            socket.default_value = value

    def math(self, operation, a, b=0.0, clamp=False):
        node = self.add('ShaderNodeMath', {'operation': operation, 'use_clamp': clamp})
        self.set(node.inputs[0], a)
        self.set(node.inputs[1], b)
        return node.outputs[0]

    def mix(self, factor, a, b, blend='MIX'):
        node = self.add('ShaderNodeMix', {'data_type': 'RGBA', 'blend_type': blend})
        self.set(node.inputs['Factor'], factor)
        self.set(node.inputs[6], a)
        self.set(node.inputs[7], b)
        return node.outputs[2]

    def range(self, value, start, end, to_start=0.0, to_end=1.0):
        node = self.add('ShaderNodeMapRange', {'interpolation_type': 'SMOOTHSTEP'}, Value=value)
        for name, number in zip(('From Min', 'From Max', 'To Min', 'To Max'), (start, end, to_start, to_end)):
            node.inputs[name].default_value = number
        return node.outputs['Result']

    def noise(self, scale, detail=4.0, vector=None):
        node = self.add('ShaderNodeTexNoise', Scale=scale, Detail=detail)
        node.inputs['Vector'].default_value = (0, 0, 0)
        self.tree.links.new(vector or self.place(), node.inputs['Vector'])
        return node.outputs['Fac']

    def place(self):
        """Moves together with the object."""
        return self.add('ShaderNodeTexCoord').outputs['Object']

    def world(self):
        return self.add('ShaderNodeNewGeometry').outputs['Position']

    def rest_world(self):
        """The place before the repair video moves a part, so the marks stay where they are on it."""
        shift = self.add('ShaderNodeAttribute', {'attribute_type': 'OBJECT', 'attribute_name': 'shift'})
        node = self.add('ShaderNodeVectorMath', {'operation': 'SUBTRACT'})
        self.tree.links.new(self.world(), node.inputs[0])
        self.tree.links.new(shift.outputs['Vector'], node.inputs[1])
        return node.outputs[0]

    def axis(self, vector, name):
        return self.add('ShaderNodeSeparateXYZ', Vector=vector).outputs[name]

    def picture(self, texture, kind, size):
        """A tiled picture from the library. The size is in meters."""
        path = CACHE / 'textures' / texture / f'{kind}.jpg'
        mapping = self.add('ShaderNodeMapping', Vector=self.place())
        mapping.inputs['Scale'].default_value = (1 / size,) * 3
        node = self.add('ShaderNodeTexImage', {
            'image': bpy.data.images.load(str(path), check_existing=True),
            'projection': 'BOX',
            'projection_blend': 0.2,
        }, Vector=mapping.outputs[0])
        if kind != 'diffuse':
            node.image.colorspace_settings.name = 'Non-Color'
        return node.outputs['Color']

    def corner(self, radius):
        """Rounded edges, and a mask that shows where they are."""
        bevel = self.add('ShaderNodeBevel', {'samples': 6}, Radius=radius).outputs[0]
        normal = self.add('ShaderNodeNewGeometry').outputs['Normal']
        dot = self.add('ShaderNodeVectorMath', {'operation': 'DOT_PRODUCT'})
        self.tree.links.new(bevel, dot.inputs[0])
        self.tree.links.new(normal, dot.inputs[1])
        return bevel, self.range(dot.outputs['Value'], 0.985, 0.88)

    def bump(self, height, strength, distance, normal=None):
        node = self.add('ShaderNodeBump', Height=height, Strength=strength, Distance=distance)
        if normal:
            self.tree.links.new(normal, node.inputs['Normal'])
        return node.outputs[0]

    def shade(self, color, roughness, metallic=0.0, normal=None, **inputs):
        node = self.add('ShaderNodeBsdfPrincipled', Base_Color=color, Roughness=roughness, Metallic=metallic, **inputs)
        if normal:
            self.tree.links.new(normal, node.inputs['Normal'])
        self.show(node)
        return node

    def show(self, node):
        self.tree.links.new(node.outputs[0], self.output.inputs['Surface'])

    def show_below(self, height, node):
        """The part above this height is invisible."""
        is_above = self.math('GREATER_THAN', self.axis(self.world(), 'Z'), height)
        mixer = self.add('ShaderNodeMixShader', Fac=is_above)
        self.tree.links.new(node.outputs[0], mixer.inputs[1])
        self.tree.links.new(self.add('ShaderNodeBsdfTransparent').outputs[0], mixer.inputs[2])
        self.show(mixer)


def enamel(color, wear=0.5, roughness=0.34, grain=0.35, streaks=0.42):
    """Machine paint on cast iron: worn on the edges, with dust on the top."""

    def build(n):
        normal, edge = n.corner(0.006)
        spots = n.noise(9, 8)
        fine = n.noise(160, 2)
        worn = n.math('MULTIPLY', edge, n.range(n.noise(26, 6), 0.62 - wear * 0.25, 0.7))
        shade = n.mix(n.range(spots, 0.3, 0.75, 0.0, 0.35), color, tuple(c * 0.55 for c in color))
        up = n.axis(n.add('ShaderNodeNewGeometry').outputs['Normal'], 'Z')
        dust = n.math('MULTIPLY', n.range(up, 0.35, 1.0, 0.0, 0.32), n.range(n.noise(5, 6), 0.35, 0.7))
        shade = n.mix(dust, shade, (0.36, 0.34, 0.3))
        corner = n.add('ShaderNodeAmbientOcclusion', {'samples': 6}, Distance=0.07).outputs['AO']
        shade = n.mix(n.range(corner, 0.75, 0.25, 0.0, 0.7), shade, (0.022, 0.02, 0.016))
        # Water and oil leave marks that run down
        run = n.add('ShaderNodeMapping', Vector=n.rest_world())
        run.inputs['Scale'].default_value = (13, 13, 0.9)
        marks = n.math('MULTIPLY', n.range(n.noise(1, 5, run.outputs[0]), 0.54, 0.72), n.range(up, 0.5, -0.1))
        shade = n.mix(n.math('MULTIPLY', marks, streaks), shade, (0.05, 0.042, 0.03))
        shade = n.mix(worn, shade, (0.24, 0.235, 0.225))
        rough = n.math('ADD', n.range(spots, 0.3, 0.8, roughness - 0.05, roughness + 0.16), n.math('MULTIPLY', dust, 0.8))
        n.shade(shade, rough, n.math('MULTIPLY', worn, 0.7), n.bump(fine, grain, 0.0012, normal))

    return build


def metal(color, roughness, grain=0.1):
    def build(n):
        normal, _ = n.corner(0.0025)
        stain = n.noise(14, 6)
        shade = n.mix(n.range(stain, 0.45, 0.8, 0.0, 0.5), color, tuple(c * 0.5 for c in color))
        n.shade(shade, n.range(stain, 0.3, 0.8, roughness, roughness + 0.22), 1.0, n.bump(n.noise(220, 2), grain, 0.0006, normal))

    return build


def plain(color, roughness=0.5, metallic=0.0, radius=0.003):
    def build(n):
        normal, _ = n.corner(radius)
        stain = n.range(n.noise(7, 6), 0.4, 0.8, 0.0, 0.25)
        n.shade(n.mix(stain, color, tuple(c * 0.6 for c in color)), n.math('ADD', stain, roughness), metallic, normal)

    return build


def tiled(texture, size, tint=None, relief=0.5, depth=0.01, rough=(0.0, 1.0)):
    """A material from the library."""

    def build(n):
        color = n.picture(texture, 'diffuse', size)
        if tint:
            color = n.mix(1.0, color, tint, 'MULTIPLY')
        roughness = n.range(n.picture(texture, 'rough', size), 0, 1, *rough)
        n.shade(color, roughness, 0.0, n.bump(n.picture(texture, 'height', size), relief, depth))

    return build


def glow(color, strength):
    def build(n):
        n.show(n.add('ShaderNodeEmission', Color=color, Strength=strength))

    return build


def floor(n):
    """Sealed concrete with a soft reflection."""
    color = n.mix(1.0, n.picture('concrete_floor_worn_001', 'diffuse', 3.2), (0.92, 0.93, 0.9), 'MULTIPLY')
    large = n.noise(0.35, 5, n.world())
    color = n.mix(n.range(large, 0.42, 0.7, 0.0, 0.45), color, (0.12, 0.115, 0.105))
    roughness = n.range(n.picture('concrete_floor_worn_001', 'rough', 3.2), 0.1, 0.9, 0.2, 0.5)
    n.shade(color, n.math('ADD', roughness, n.range(large, 0.4, 0.7, 0.0, 0.18)), 0.0,
            n.bump(n.picture('concrete_floor_worn_001', 'height', 3.2), 0.25, 0.004))


def wall(n):
    """Light plaster above a band of green oil paint."""
    height = n.axis(n.world(), 'Z')
    plaster = n.mix(1.0, n.picture('white_plaster_02', 'diffuse', 2.6), (2.1, 2.12, 2.05), 'MULTIPLY')
    band = n.math('LESS_THAN', height, 1.5)
    line = n.math('MULTIPLY', n.math('GREATER_THAN', height, 1.5), n.math('LESS_THAN', height, 1.54))
    oil = n.mix(n.range(n.noise(1.2, 6, n.world()), 0.35, 0.75, 0.0, 0.5), (0.2, 0.31, 0.27), (0.14, 0.22, 0.19))
    color = n.mix(line, n.mix(band, plaster, oil), (0.03, 0.05, 0.045))
    dirt = n.math('MULTIPLY', n.range(height, 0.7, 0.05), n.range(n.noise(3, 6, n.world()), 0.35, 0.7))
    color = n.mix(n.math('MULTIPLY', dirt, 0.6), color, (0.05, 0.045, 0.035))
    n.shade(color, n.mix(band, (0.85, 0.85, 0.85), (0.36, 0.36, 0.36)), 0.0,
            n.bump(n.picture('white_plaster_02', 'height', 2.6), 0.4, 0.006))


def glass(n):
    """Lets the light through without noise."""
    clear = n.add('ShaderNodeBsdfTransparent', Color=(0.93, 0.96, 0.95))
    mirror = n.add('ShaderNodeBsdfGlossy', Color=(1, 1, 1), Roughness=0.03)
    n.show(n.add('ShaderNodeMixShader', Fac=0.06))
    mixer = n.tree.nodes[-1]
    n.tree.links.new(clear.outputs[0], mixer.inputs[1])
    n.tree.links.new(mirror.outputs[0], mixer.inputs[2])


def water(n):
    waves = n.bump(n.noise(1.6, 3, n.world()), 0.14, 0.05)
    n.shade(n.mix(n.noise(0.3, 3, n.world()), (0.012, 0.075, 0.085), (0.02, 0.11, 0.105)), 0.05, 0.0, waves)


def grass(n):
    near = n.picture('leafy_grass', 'diffuse', 5)
    color = n.mix(n.range(n.noise(0.09, 6, n.world()), 0.35, 0.7), n.mix(1.0, near, (0.42, 0.78, 0.36), 'MULTIPLY'),
                  n.mix(1.0, near, (0.72, 0.95, 0.52), 'MULTIPLY'))
    n.shade(color, 0.95, 0.0, n.bump(n.picture('leafy_grass', 'height', 5), 0.8, 0.05))


# Height of the hoist in the hall. The chain rolls up in it
HOIST = 4.3


def chain(n):
    n.show_below(HOIST, n.add('ShaderNodeBsdfPrincipled', Base_Color=(0.62, 0.62, 0.61), Roughness=0.3, Metallic=1.0))


def bearing(n):
    """The colors are stored in the shape, like in the model file."""
    color = n.add('ShaderNodeVertexColor').outputs['Color']
    corner = n.add('ShaderNodeAmbientOcclusion', {'samples': 6, 'only_local': True}, Distance=0.04).outputs['AO']
    color = n.mix(n.range(corner, 0.8, 0.3, 0.0, 0.8), color, (0.02, 0.017, 0.014))
    n.shade(color, n.range(n.noise(5, 3), 0.3, 0.8, 0.27, 0.42), 0.78)


def screen(path):
    """A screen in the hall that shows another scene of the demo."""

    def build(n):
        if not path.exists():
            n.show(n.add('ShaderNodeEmission', Color=(0.05, 0.06, 0.06), Strength=1.0))
            return
        image = bpy.data.images.load(str(path), check_existing=True)
        image.reload()
        # The importer turns the picture coordinates upside down when the model has no picture of its own
        upright = n.add('ShaderNodeMapping', Vector=n.add('ShaderNodeTexCoord').outputs['UV'])
        upright.inputs['Location'].default_value = (0, 1, 0)
        upright.inputs['Scale'].default_value = (1, -1, 1)
        picture = n.add('ShaderNodeTexImage', {'image': image}, Vector=upright.outputs[0])
        n.show(n.add('ShaderNodeEmission', Color=picture.outputs['Color'], Strength=0.16))

    return build


def printed(n, image):
    """Paper, plates and labels keep the picture from the page."""
    picture = n.add('ShaderNodeTexImage', {'image': image}, Vector=n.add('ShaderNodeTexCoord').outputs['UV'])
    dirt = n.range(n.noise(8, 6), 0.45, 0.8, 0.0, 0.3)
    n.shade(n.mix(dirt, picture.outputs['Color'], (0.2, 0.16, 0.1), 'MIX'), 0.55, 0.0, n.bump(n.noise(40, 3), 0.1, 0.002))


GREEN = (0.03, 0.105, 0.085)
YELLOW = (0.6, 0.27, 0.004)

LOOKS = {
    'paint': enamel(GREEN),
    'pipe': enamel((0.33, 0.36, 0.34), wear=0.35, roughness=0.42),
    'guard': enamel(YELLOW, wear=0.6, streaks=0),
    'crane': enamel(YELLOW, wear=0.5, streaks=0.12),
    'red': enamel((0.42, 0.018, 0.012), wear=0.7),
    'frame': enamel((0.045, 0.05, 0.05), wear=0.5, roughness=0.45),
    'cabinet': enamel((0.5, 0.51, 0.48), wear=0.15, roughness=0.4, grain=0.12),
    'door': enamel((0.1, 0.17, 0.145), wear=0.35, roughness=0.45),
    'beam': enamel((0.42, 0.43, 0.41), wear=0.2, roughness=0.55),
    'window': enamel((0.05, 0.055, 0.055), wear=0.2, roughness=0.5),
    'steel': metal((0.62, 0.62, 0.61), 0.24),
    'steel-dark': metal((0.12, 0.12, 0.12), 0.42),
    'bolt': metal((0.5, 0.49, 0.46), 0.34),
    'brass': metal((0.72, 0.48, 0.18), 0.26),
    'chain': chain,
    'rubber': plain((0.018, 0.018, 0.018), 0.6),
    'plastic-dark': plain((0.02, 0.021, 0.022), 0.35),
    'card': plain((0.72, 0.62, 0.38), 0.75),
    'cover': plain((0.1, 0.02, 0.018), 0.5),
    'skirting': plain((0.045, 0.05, 0.048), 0.5),
    'line': plain((0.62, 0.4, 0.03), 0.5),
    'road-line': plain((0.7, 0.7, 0.68), 0.7),
    'drain': plain((0.01, 0.01, 0.01), 0.6),
    'hatch': plain((0.35, 0.37, 0.37), 0.4, 0.5),
    'tank': plain((0.56, 0.6, 0.57), 0.42, 0.0, 0.03),
    'grating': plain((0.3, 0.31, 0.31), 0.45, 0.8),
    'sand': plain((0.42, 0.33, 0.2), 0.95),
    'floor': floor,
    'wall': wall,
    'wall-outside': tiled('white_plaster_02', 2.6, (1.3, 1.28, 1.2)),
    'plinth': tiled('concrete_floor_worn_001', 1.7, (1.05, 1.04, 1.0), relief=0.7),
    'ceiling': tiled('corrugated_iron_03', 1.6, (4.2, 3.7, 3.5), relief=0.9, depth=0.03),
    'wood': tiled('wood_table_worn', 1.1, (0.95, 0.85, 0.72), relief=0.5, depth=0.004),
    'asphalt': tiled('aerial_asphalt_01', 9, (0.92, 0.84, 0.72)),
    'gravel': tiled('gravel_floor_02', 2.6, (1.0, 0.97, 0.9), relief=0.9, depth=0.03),
    'roof': tiled('bitumen', 4, (1.5, 1.5, 1.5)),
    'grass': grass,
    'water': water,
    'glass': glass,
    'bearing-steel': bearing,
    'bearing-crack': plain((0.002, 0.002, 0.002), 1.0),
    'daylight': glow((0.85, 0.93, 1.0), 2.4),
    'exit': glow((0.02, 0.42, 0.16), 0.9),
    'lamp-green': glow((0.05, 0.85, 0.2), 1.6),
    'lamp-off': plain((0.09, 0.1, 0.09), 0.15),
    'screen-off': plain((0.03, 0.055, 0.05), 0.12),
    'lamp-fault': glow((1.0, 0.03, 0.015), 5.0),
    'lamp-run': plain((0.09, 0.1, 0.09), 0.15),
    'screen-heat': screen(MEDIA / 'heat/hot.webp'),
    'screen-heat-fixed': screen(CACHE / 'heat-fixed.webp'),
    'screen-repair': screen(MEDIA / 'repair.webp'),
}


def dress(changes=None):
    """Gives every imported material its look, or another look to some of them."""
    for material in bpy.data.materials:
        name = material.name.split('.')[0]
        if changes is not None:
            if name in changes:
                LOOKS[changes[name]](Nodes(material))
            continue
        if name.startswith('print-'):
            image = next((node.image for node in material.node_tree.nodes if node.type == 'TEX_IMAGE'), None)
            printed(Nodes(material), image)
        elif name in LOOKS:
            LOOKS[name](Nodes(material))
