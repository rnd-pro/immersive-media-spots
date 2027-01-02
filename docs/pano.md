# ims-pano

360° panorama viewer with WebGL rendering.

## Tag

```html
<ims-pano src-data="path/to/data.json"></ims-pano>
```

## Attributes

| Attribute | Description |
|---|---|
| `src-data` | URL to JSON config |
| `lazy` | Enable lazy loading |
| `no-preloader` | Disable loading spinner |

## Widget Data (`ImsPanoData`)

```json
{
  "imsType": "pano",
  "autoplay": false,
  "fov": 90,
  "urlTemplate": "https://cdn.example.com/images/{UID}/{VARIANT}",
  "variants": ["1024", "2048", "4096"],
  "maxVariantName": "max",
  "cdnIdList": ["eb698ef5-0eb6-48a1-1641-08862eae1700"]
}
```

### Properties

| Property | Type | Default | Description |
|---|---|---|---|
| `imsType` | `string` | `'pano'` | Widget type identifier |
| `srcList` | `string[]` | — | Panorama image URL(s) |
| `autoplay` | `boolean` | `false` | Auto-rotate on load |
| `fov` | `number` | `80` | Field of view in degrees |
| `startPosition` | `number` | `50` | Initial view direction, as a percentage of the image width |
| `hideUi` | `boolean` | `false` | Hide toolbar |
| `urlTemplate` | `string` | — | URL template with placeholders |
| `variants` | `string[]` | — | Available picture widths. The widget loads the one that fits its height, the field of view and the screen, and a larger one when the visitor zooms in |
| `maxVariantName` | `string` | `'max'` | Name of the largest variant. It is loaded when `variants` are too small for the view, or when there are none |

## Public API

| Method | Description |
|---|---|
| `lookAt(lon, lat)` | Set camera direction (degrees) |
| `setFov(deg)` | Set field of view (10–max) |
| `toggleAutoRotate()` | Toggle auto-rotation |
| `getAnchor({ x, y })` | Get the `anchor` of a [hotspot](./hotspots.md#anchors) at a place of the picture, `x` and `y` are shares of its size (0…1) |

## Events

See [events.md](./events.md) for standard IMS lifecycle events.
