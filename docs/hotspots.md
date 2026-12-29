# ims-hotspots

Interactive overlay with positioned spots bound to host widget state. Used for hypermedia navigation between IMS widgets.

## Tag

```html
<ims-hotspots src-data="path/to/hotspots.json"></ims-hotspots>
```

Placed as a child of any IMS widget (uses `<slot>`):

```html
<ims-spinner src-data="spinner.json">
  <ims-hotspots src-data="hotspots.json"></ims-hotspots>
</ims-spinner>
```

Or managed automatically by `ims-viewer`:

```html
<ims-viewer src-data="spinner.json" hotspots="hotspots.json"></ims-viewer>
```

## Widget Data

```json
{
  "imsType": "hotspots",
  "version": "1.0.0",
  "spots": [
    {
      "id": "interior",
      "label": "See interior →",
      "color": "#f40",
      "targetSrcData": "../pano/test-data.json",
      "targetHotspotsData": "../pano/pano-hotspots.json",
      "x": 0.7,
      "y": 0.4,
      "visible": { "frame": [20, 40] },
      "keyframes": {
        "20": { "x": 0.65, "y": 0.4 },
        "30": { "x": 0.7, "y": 0.38 },
        "40": { "x": 0.75, "y": 0.42 }
      }
    }
  ]
}
```

## Spot Properties

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique spot identifier |
| `label` | `string` | Display text |
| `x` | `number` | Normalized x position (0…1) |
| `y` | `number` | Normalized y position (0…1) |
| `anchor` | `object` | Object in a panorama, on a 3D model or on a map that the spot stays on (see below) |
| `color` | `string` | Override mark dot color (any CSS color value) |
| `targetSrcData` | `string` | Navigate to another IMS widget (viewer handles this) |
| `targetHotspotsData` | `string` | Hotspot config for the target widget |
| `url` | `string` | Open external URL. `javascript:` links are not opened |
| `action` | `string` | Call method on host widget (e.g. `"pause"`) |
| `emit` | `string` | Dispatch custom event |
| `visible` | `object` | Visibility rules (see below) |
| `keyframes` | `object` | Position animation (see below) |
| `stateKey` | `string` | Which host state key drives keyframes (default: first key from host) |

## State-Bound Coordinates

Coordinates are normalized (0…1) relative to the picture that the widget shows, not to the widget itself. When the widget has another shape than the picture, for example in fullscreen, spots stay on their objects. `ims-map`, and `ims-audio` without `coverUrl`, have no picture, so their spots are placed relative to the widget.

Every widget exposes a `hotspotState` getter returning a keyed state object. The table below shows the state keys for each widget type:

| Widget | State Keys | Meaning |
|---|---|---|
| spinner | `frame` | Frame index |
| gallery | `image` | Image index |
| pano | `yaw`, `pitch` | Camera direction — yaw normalized to 0–360°, pitch clamped ±85° |
| diff | `share` | Slider position (0–100) |
| video | `time` | Playback seconds |
| audio | `time` | Playback seconds |
| model | `rotationX`, `rotationY` | Model rotation normalized to −π…π radians |

## Anchors

In `ims-pano`, `ims-model` and `ims-map` a spot can be attached to an object with `anchor`. The widget calculates the position, so the spot follows its object when the visitor turns, tilts, moves or zooms the view, in any window shape. Anchored spots do not need `x`, `y` and `keyframes`.

**Panorama:** the direction of the object, in degrees.

```json
"anchor": { "yaw": 40, "pitch": 20 }
```

The image center is at `yaw` 0 and `pitch` 0. For an object at the point `px`, `py` of an image with the size `width` x `height`:

- `yaw = (px / width - 0.5) * 360`
- `pitch = (0.5 - py / height) * 180`

**3D model:** a point in the coordinates of the model file. The optional `normal` is the direction that the surface faces, the spot is hidden while this side is turned away.

```json
"anchor": { "point": [0.5, 0.4, 0.2], "normal": [0, 0, 1] }
```

**Map:** the coordinates of the place.

```json
"anchor": { "lat": 50.45, "lng": 30.52 }
```

An anchored spot is also hidden when its object is outside of the view. Other parts of the model do not hide it, use `normal` or `visible` for that. `visible` rules work together with `anchor`.

To get the anchor for a place that the visitor or an editor points at, call `getAnchor({ x, y })` of the widget with shares of the picture (0…1), or of the map size. It returns `null` when there is nothing to attach to, for example beside a 3D model:

```js
let box = widget.pictureRect || widget.getBoundingClientRect();
let anchor = widget.getAnchor({
  x: (event.clientX - box.x) / box.width,
  y: (event.clientY - box.y) / box.height,
});
```

## Visibility Rules

Show/hide spots based on widget state:

```json
{ "frame": [10, 25] }     // visible frames 10–25
{ "image": 2 }            // image 2 only
{ "yaw": [170, 190] }     // camera direction range
{ "time": [15, 30] }      // time range in seconds
{ "share": [30, 70] }     // diff slider range (0–100)
{ "rotationY": [-1, 1] }  // model rotation range (radians)
```

Multiple keys can be combined — the spot is visible only when **all** conditions are met:

```json
{ "yaw": [170, 190], "pitch": [-10, 10] }
```

No `visible` property = always visible.

## Keyframe Animation

Interpolate position between keyed states:

```json
"keyframes": {
  "0":  { "x": 0.3, "y": 0.4 },
  "15": { "x": 0.6, "y": 0.35 },
  "30": { "x": 0.8, "y": 0.5 }
}
```

Keys = frame/image index, seconds, or other state value. Positions interpolate linearly.

For widgets with multiple state keys (e.g. pano has `yaw` and `pitch`), use the `stateKey` property to select which key drives the keyframes:

```json
{
  "id": "portal",
  "label": "Enter →",
  "x": 0.5,
  "y": 0.5,
  "stateKey": "yaw",
  "visible": { "yaw": [80, 120] },
  "keyframes": {
    "80":  { "x": 0.8, "y": 0.4 },
    "100": { "x": 0.5, "y": 0.45 },
    "120": { "x": 0.2, "y": 0.4 }
  }
}
```

## Custom Widget Integration

Any custom widget extending `ImsBaseClass` can support hotspots by implementing a `hotspotState` getter:

```js
get hotspotState() {
  return { myKey: this.someValue };
}
```

Three more members are optional:

```js
/** Place of the picture on the page, a DOMRect. Without it, spots are placed relative to the widget */
get pictureRect() {
  return this.canvas.getBoundingClientRect();
}

/** Place of an anchored spot in shares of the picture (0…1), or null to hide the spot */
getAnchorPosition(anchor) {
  return { x: 0.5, y: 0.5 };
}

/** The reverse: anchor for a place in shares of the picture, or null when there is nothing to attach to */
getAnchor({ x, y }) {
  return { myPoint: this.findPoint(x, y) };
}
```

## CSS Custom Properties

| Property | Default | Description |
|---|---|---|
| `--ims-hotspot-bg` | `rgba(0,0,0,0.6)` | Spot background |
| `--ims-hotspot-bg-hover` | `rgba(0,0,0,0.8)` | Hover background |
| `--ims-hotspot-color` | `#fff` | Text color |
| `--ims-hotspot-font-size` | `13px` | Label font size |
| `--ims-accent` | `#08f` | Indicator dot color (global) |
| `--ims-focus-outline` | `2px solid currentColor` | Keyboard focus outline of spots, toolbar buttons and volume sliders (global) |

Per-spot `color` property overrides `--ims-accent` for individual spots.

## Events

| Event | Detail | Description |
|---|---|---|
| `ims-hotspot-click` | `HotspotSpot` | Fired when a spot is clicked. Bubbles + composed. |
