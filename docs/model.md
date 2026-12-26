# ims-model

3D model viewer with GLTF/GLB support.

## Tag

```html
<ims-model src-data="path/to/data.json"></ims-model>
```

## Attributes

| Attribute | Description |
|---|---|
| `src-data` | URL to JSON config |
| `lazy` | Enable lazy loading |
| `no-preloader` | Disable loading spinner |

## Widget Data (`ImsModelData`)

```json
{
  "imsType": "model",
  "autoplay": false,
  "fov": 45,
  "bgColor": "",
  "envMapUrl": "./surroundings.jpg",
  "envMapIntensity": 1,
  "srcList": ["./model.glb"]
}
```

### Properties

| Property | Type | Default | Description |
|---|---|---|---|
| `imsType` | `string` | `'model'` | Widget type identifier |
| `srcList` | `string[]` | — | Model file URL(s) (GLTF/GLB) |
| `autoplay` | `boolean` | `true` | Auto-rotate on load |
| `fov` | `number` | `45` | Camera field of view |
| `bgColor` | `string` | — | Background color (CSS color string) |
| `envMapUrl` | `string` | — | 360° panorama image (JPG, PNG or WebP) that the model reflects. HDR files are not supported |
| `envMapIntensity` | `number` | `1` | Strength of the light and reflections from `envMapUrl` |
| `hideUi` | `boolean` | `false` | Hide toolbar |
| `urlTemplate` | `string` | — | URL template with placeholders |
| `variants` | `string[]` | — | Available size variants |

## Public API

| Method | Description |
|---|---|
| `resetCamera()` | Reset camera to initial position |
| `setRotation(x, y)` | Set model rotation (radians) |
| `toggleAutoRotate()` | Toggle auto-rotation |
| `getAnchor({ x, y })` | Get the `anchor` of a [hotspot](./hotspots.md#anchors) at a place of the picture, `x` and `y` are shares of its size (0…1). `null` beside the model |

## Events

See [events.md](./events.md) for standard IMS lifecycle events.
