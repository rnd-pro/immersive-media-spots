# ims-viewer

Universal loader that dynamically imports and renders any IMS widget based on the `imsType` field in the source data. Also serves as the **hypermedia navigation container** when combined with `ims-hotspots`.

## Tag

```html
<ims-viewer src-data="path/to/data.json"></ims-viewer>
```

With hotspots:

```html
<ims-viewer src-data="spinner.json" hotspots="shop-hotspots.json"></ims-viewer>
```

## How It Works

1. Fetches JSON from `src-data` URL
2. Reads `imsType` (e.g. `"spinner"`, `"gallery"`, `"diff"`)
3. Dynamically imports the widget module via `url-template`
4. Creates `<ims-{imsType}>` element, passes `src-data` as blob URL
5. If `hotspots` attribute is set, creates `<ims-hotspots>` overlay inside the widget

## Attributes

| Attribute | Description |
|---|---|
| `src-data` | URL to JSON config (must contain `imsType` field) |
| `url-template` | ES module URL pattern. Placeholders: `{{version}}`, `{{imsType}}`. In a config these values can contain only letters, digits and `. ^ ~ - _` |
| `version` | Override version for CDN URL (default: from source data or `latest`) |
| `hotspots` | URL to hotspot config JSON (see [hotspots.md](./hotspots.md)) |
| `dispatch-events` | Report loading errors of the viewer itself as `ims-error` (see [events.md](./events.md)) |
| `cast-next` | Marker — all attributes after this are forwarded to child widget |

## Default URL Template

```
https://cdn.jsdelivr.net/npm/immersive-media-spots@{{version}}/{{imsType}}/+esm
```

Override for local development:

```html
<ims-viewer 
  src-data="../spinner/test-data.json" 
  url-template="../{{imsType}}/index.js">
</ims-viewer>
```

## Hypermedia Navigation

When `hotspots` is set, the viewer handles hotspot click events:

- **`targetSrcData`** — pushes current state to history, loads new widget + hotspots
- **`url`** — opens external link
- **`action`** — calls method on child widget

A **back button** (←) appears when navigation history is non-empty.

```
spinner.json ──hotspot──▶ pano.json ──hotspot──▶ gallery.json
                                                       │
                                          ← back ◀─────┘
```

While a [YouTube video](./video.md#youtube-videos) is open, the toolbar is a bar above the player. Its last button returns to the cover. Opening the navigation graph closes the player too.

### Navigation graph

The toolbar also has a button that opens the navigation graph: an overlay with the IMS objects of the story and the links between them. It appears as soon as the story has a link to another IMS object.

- Every newly opened object adds its hotspots, and the markers of `ims-map`, that have `targetSrcData`.
- Each object is listed once, with the label of the first link to it and its IMS type. The start object gets a label when another object links to it.
- A filled dot marks a visited object. The frame and the colored lines mark the current object and its links.
- A click on an object opens it like a hotspot does, so the back button returns to the previous one.
- The graph opens in full. The wheel or a pinch zooms it, and dragging moves it.
- A click beside the objects, the Esc key or the same button closes the graph.

A hotspot does not contain the type of its target. The viewer reads it from the target config when the graph is opened.

## Attribute Forwarding (`cast-next`)

```html
<ims-viewer 
  src-data="./spinner.json"
  cast-next
  autoplay="true"
  no-ui>
</ims-viewer>
```

All attributes after `cast-next` (`autoplay`, `no-ui`) are set on the child widget.

## Styling

The loaded widget fills the viewer, so it is enough to set the size of the viewer. Page styles for the child widget override this default:

```css
ims-viewer {
  width: 640px;
  height: 400px;
}
```

The navigation graph uses the `--ims-hotspot-*` tokens (see [hotspots.md](./hotspots.md)) and `--ims-accent`.

## Public API

| Method | Description |
|---|---|
| `goBack()` | Navigate to the previous view in the history stack |
| `goHome()` | Navigate to the initial (first) view, clearing all history |
| `toggleGraph()` | Open or close the navigation graph |

## Events

Hotspot navigation fires `ims-hotspot-click` (see [hotspots.md](./hotspots.md)). Standard lifecycle events are emitted by the child widget when its config enables them (see [events.md](./events.md)).
