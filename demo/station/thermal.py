"""The same station, seen by a thermal camera."""
import bpy

from materials import HOIST, Nodes

# Degrees Celsius at the ends of the palette
COLDEST = 9
HOTTEST = 88

# The usual palette of thermal cameras, in linear light
PALETTE = [
    (0.0, (0.002, 0.001, 0.02)),
    (0.14, (0.018, 0.004, 0.13)),
    (0.3, (0.12, 0.004, 0.3)),
    (0.46, (0.42, 0.01, 0.24)),
    (0.6, (0.8, 0.07, 0.03)),
    (0.76, (1.0, 0.3, 0.004)),
    (0.9, (1.0, 0.72, 0.08)),
    (1.0, (1.0, 0.98, 0.75)),
]

# Usual temperatures of the surfaces
DEFAULT = 19
SURFACES = {
    'pipe': 12.5,
    'floor': 17,
    'line': 17.5,
    'drain': 14,
    'plinth': 17.5,
    'wall': 18.5,
    'ceiling': 22,
    'beam': 21,
    'glass': 10,
    'daylight': 10,
    'window': 14,
    'door': 15,
    'cabinet': 27,
    'screen-heat': 36,
    'screen-repair': 36,
    'screen-off': 31,
    'lamp-fault': 40,
    'lamp-run': 38,
    'lamp-green': 38,
    'frame': 18,
}

# Distance between the pumps along the Y axis of Blender
PUMP_STEP = 5


def look(n, base, peak, is_machine, is_chain):
    """Bearing housing and motor are warm, the water in the casing is cold."""
    position = n.world()
    x, y, z = (n.axis(position, name) for name in 'XYZ')
    temperature = base
    if is_machine:
        # Every pump has its own center
        row = n.math('ROUND', n.math('DIVIDE', y, PUMP_STEP))
        near = n.math('SUBTRACT', y, n.math('MULTIPLY', row, PUMP_STEP))
        is_faulty = n.math('LESS_THAN', n.math('ABSOLUTE', row), 0.5)

        def distance(center, height, stretch):
            along = n.math('MULTIPLY', n.math('SUBTRACT', x, center), stretch)
            up = n.math('SUBTRACT', z, height)
            total = 0
            for part in (along, near, up):
                total = n.math('ADD', total, n.math('POWER', n.math('ABSOLUTE', part), 2))
            return n.math('SQRT', total)

        motor = n.range(distance(1.62, 1.02, 0.55), 0.86, 0.25, 0, 27)
        water = n.range(distance(-1.0, 1.02, 0.7), 0.95, 0.3, 0, -5)
        top = n.math('ADD', n.math('MULTIPLY', is_faulty, peak - 52), 52 - base)
        housing = n.math('MULTIPLY', top, n.range(distance(0.2, 1.02, 0.62), 0.92, 0.16))
        warm = n.math('MAXIMUM', motor, housing)
        temperature = n.math('ADD', base, n.math('ADD', warm, water))
    # Edges and small differences keep the shapes readable
    facing = n.add('ShaderNodeLayerWeight', Blend=0.35).outputs['Facing']
    corner = n.add('ShaderNodeAmbientOcclusion', {'samples': 8}, Distance=0.5).outputs['AO']
    detail = n.math('ADD', n.math('MULTIPLY', facing, -3.2), n.math('MULTIPLY', n.math('SUBTRACT', corner, 0.7), 6.5))
    detail = n.math('ADD', detail, n.math('MULTIPLY', n.math('SUBTRACT', n.noise(2.2, 5, position), 0.5), 3.0))
    if not is_machine:
        detail = n.math('ADD', detail, n.math('MULTIPLY', z, 0.7))
    above = n.math('SUBTRACT', n.math('ADD', temperature, detail), COLDEST)
    share = n.math('POWER', n.math('DIVIDE', above, HOTTEST - COLDEST, True), 0.74)
    ramp = n.add('ShaderNodeValToRGB', Fac=share)
    elements = ramp.color_ramp.elements
    elements[0].position, elements[0].color = PALETTE[0][0], (*PALETTE[0][1], 1)
    elements[1].position, elements[1].color = PALETTE[-1][0], (*PALETTE[-1][1], 1)
    for place, color in PALETTE[1:-1]:
        elements.new(place).color = (*color, 1)
    glow = n.add('ShaderNodeEmission', Color=ramp.outputs['Color'], Strength=1.0)
    if is_chain:
        n.show_below(HOIST, glow)
    else:
        n.show(glow)


MACHINE = {'paint', 'guard', 'steel', 'steel-dark', 'bolt', 'brass', 'bearing-steel', 'rubber', 'print-plate', 'print-tag', 'card', 'print-gauge'}


class ThermalCamera:
    """Swaps all materials, and puts them back."""

    def __init__(self):
        self.views = {}
        self.kept = []
        self.day = None

    def _get_view(self, name, peak):
        key = (name, peak)
        if key not in self.views:
            material = bpy.data.materials.new(f'thermal-{name}-{peak}')
            look(Nodes(material), SURFACES.get(name, DEFAULT), peak, name in MACHINE, name == 'chain')
            self.views[key] = material
        return self.views[key]

    def turn_on(self, peak):
        """The peak is the temperature of the bearing housing of P-102."""
        # Without this the daylight shines through the gap of the gate
        self.day = bpy.context.scene.world
        sky = bpy.data.worlds.new('thermal-sky')
        sky.use_nodes = True
        sky.node_tree.nodes['Background'].inputs['Color'].default_value = (*PALETTE[0][1], 1)
        bpy.context.scene.world = sky
        for item in bpy.data.objects:
            if item.type != 'MESH':
                continue
            for slot in item.material_slots:
                if slot.material and not slot.material.name.startswith('thermal-'):
                    self.kept.append((slot, slot.material))
                    slot.material = self._get_view(slot.material.name.split('.')[0], peak)

    def turn_off(self):
        for slot, material in self.kept:
            slot.material = material
        self.kept = []
        bpy.context.scene.world = self.day
