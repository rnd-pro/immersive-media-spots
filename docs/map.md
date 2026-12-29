# ims-map

Interactive tile-based map widget powered by [Leaflet.js](https://leafletjs.com/) v2. Displays map tiles with optional markers. Markers support popups with interactive actions: opening URLs, navigating to other IMS scenes, calling widget API methods, and custom colors.

## Tag

```html
<ims-map src-data="path/to/data.json"></ims-map>
```

## Widget Data

```json
{
  "imsType": "map",
  "center": [48.8566, 2.3522],
  "zoom": 13,
  "markers": [
    { "lat": 48.8566, "lng": 2.3522, "label": "Paris" },
    { "lat": 48.8606, "lng": 2.3376, "label": "Louvre", "url": "https://www.louvre.fr" },
    { "lat": 48.8584, "lng": 2.2945, "label": "Eiffel Tower", "color": "#e74c3c", "api": { "setZoom": 16 } }
  ]
}
```

## Widget Data Properties

| Property | Type | Default | Description |
|---|---|---|---|
| `center` | `[number, number]` | `[0, 0]` | Map center as `[lat, lng]` |
| `zoom` | `number` | `13` | Initial zoom level |
| `minZoom` | `number` | `1` | Minimum zoom level |
| `maxZoom` | `number` | `18` | Maximum zoom level |
| `tileUrl` | `string` | OpenStreetMap | Tile layer URL template |
| `attribution` | `array` | `[]` | Credits for the tiles: a list of `{ text, url }` items, `url` is optional |
| `markers` | `array` | `[]` | Array of marker objects |

### Marker Object

| Property | Type | Description |
|---|---|---|
| `lat` | `number` | Latitude |
| `lng` | `number` | Longitude |
| `label` | `string` | Popup text. HTML tags are shown as text |
| `color` | `string` | Custom pin color (any CSS color). Renders an SVG pin icon |
| `url` | `string` | URL to open in a new tab on action click. `javascript:` links are not opened |
| `targetSrcData` | `string` | Path to another IMS data file for scene navigation |
| `targetHotspotsData` | `string` | Path to hotspots data for the target scene |
| `action` | `string` | Name of a parent component method to call |
| `api` | `object` | Map of widget method names to arguments (e.g. `{ "panTo": [lat, lng], "setZoom": 16 }`). Only the methods of `ims-map` itself are called, not the inherited ones |

When a marker has any action field (`url`, `targetSrcData`, `action`, `api`), clicking the marker opens a popup with the label and a button. Clicking the popup triggers the configured actions. A click on the map, another click on the marker or the Esc key closes the popup.

### Marker Actions

**Open URL** — opens an external link in a new tab:
```json
{ "lat": 48.86, "lng": 2.34, "label": "Louvre", "url": "https://www.louvre.fr" }
```

**Navigate to another IMS** — switches to a different widget scene (requires `ims-viewer` parent):
```json
{ "lat": 48.86, "lng": 2.34, "label": "Gallery", "targetSrcData": "../gallery/data.json" }
```

**Call widget API** — executes map methods like `panTo` and `setZoom`:
```json
{ "lat": 48.86, "lng": 2.34, "label": "Zoom here", "api": { "panTo": [48.86, 2.34], "setZoom": 16 } }
```

## Public API

| Method | Description |
|---|---|
| `panTo(lat, lng)` | Pan the map to the given coordinates |
| `setZoom(level)` | Set the zoom level |
| `getAnchor({ x, y })` | Get the `anchor` of a [hotspot](./hotspots.md#anchors) at a place of the map, `x` and `y` are shares of its size (0…1) |

## Custom Tile Providers

Override the default OpenStreetMap tiles and add the credits that the provider requires:

```json
{
  "imsType": "map",
  "center": [51.505, -0.09],
  "zoom": 13,
  "maxZoom": 17,
  "tileUrl": "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
  "attribution": [
    { "text": "© OpenStreetMap contributors", "url": "https://www.openstreetmap.org/copyright" },
    { "text": "SRTM" },
    { "text": "© OpenTopoMap (CC-BY-SA)", "url": "https://opentopomap.org" }
  ]
}
```

## Styling

```css
ims-map {
  width: 640px;
  height: 400px;
}
```

Marker popups look like hotspots and use the same `--ims-hotspot-*` tokens, see [hotspots.md](./hotspots.md#css-custom-properties).

Leaflet's CSS is part of the widget, no separate file or CDN is needed for it.

## Dependencies

- [Leaflet.js](https://leafletjs.com/) v2 — BSD 2-Clause license
- [OpenStreetMap](https://www.openstreetmap.org/) — default tile provider

## Attribution

When using the default OpenStreetMap tiles, attribution `© OpenStreetMap contributors` is **required** by the [ODbL license](https://www.openstreetmap.org/copyright). For tiles from `openstreetmap.org` the widget adds it automatically. For other tile providers set the credits they require in the `attribution` option.

The credits are behind an "i" button in the top right corner, also when `hideUi` is on. They are folded until the visitor clicks the button.

Leaflet.js attribution is optional (BSD 2-Clause).

## Acknowledgments

Thanks to [Volodymyr Agafonkin](https://github.com/mourner) and the [Leaflet](https://leafletjs.com/) team for the excellent open-source mapping library, and to the [OpenStreetMap](https://www.openstreetmap.org/) community for providing free, open map data.

## Events

See [events.md](./events.md) for standard IMS lifecycle events.
