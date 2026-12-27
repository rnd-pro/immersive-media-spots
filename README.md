[![npm version](https://badge.fury.io/js/immersive-media-spots.svg)](https://badge.fury.io/js/immersive-media-spots)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# IMS — Immersive Media Spots

<img src="https://rnd-pro.com/svg/ims/index.svg?v=1" width="200" alt="IMS: Immersive Media Spots">

**Simple web components that turn static pages into immersive, interactive media experiences.** Drop a single HTML tag — get a full-featured 360° spinner, panorama viewer, image comparison slider, or video player.

## Why IMS?

- **One tag — one widget.** Just `<ims-viewer src-data="data.json">` and you're done.
- **Universal.** Works in any stack: vanilla HTML, React, Vue, Angular, Svelte — anything that renders DOM.
- **Smart loading.** Adaptive resolution based on viewport & DPI, lazy loading via IntersectionObserver, on-demand dependency imports.
- **Hypermedia navigation.** Link widgets together with interactive hotspots — let users explore 3D products, then dive into 360°, then watch a video, all in one seamless flow.
- **Themeable.** Full CSS custom properties for colors, sizing, and layout. No CSS framework lock-in.
- **Lightweight.** Built on [Symbiote.js](https://github.com/symbiotejs/symbiote.js) — each widget loads only what it needs.

## Widgets

| Widget | Description | Docs |
|--------|-------------|------|
| **ims-spinner** | 360° product viewer with frame-by-frame rotation, autoplay, and drag interaction | [docs](./docs/spinner.md) |
| **ims-gallery** | Touch-friendly image gallery with navigation, looping, and fullscreen | [docs](./docs/gallery.md) |
| **ims-diff** | Before/after image comparison with a draggable slider | [docs](./docs/diff.md) |
| **ims-pano** | 360° panorama with inertia-based pan, zoom, and auto-rotation (Three.js) | [docs](./docs/pano.md) |
| **ims-model** | 3D model viewer for GLTF/GLB with orbit controls and auto-rotation (Three.js) | [docs](./docs/model.md) |
| **ims-video** | Video player with HLS adaptive streaming, subtitles, quality switching, and YouTube videos | [docs](./docs/video.md) |
| **ims-audio** | Audio player with real-time waveform visualization (Web Audio API) | [docs](./docs/audio.md) |
| **ims-map** | Interactive map with markers | [docs](./docs/map.md) |
| **ims-hotspots** | Interactive overlay spots with state-bound positioning and keyframe animation | [docs](./docs/hotspots.md) |
| **ims-viewer** | Universal loader — auto-imports any widget by type with version control, manages hotspot navigation and history | [docs](./docs/viewer.md) |

## Quick Start

**1.** Set up [dependencies](./docs/dependencies.md) — add an importmap or install via npm (only Symbiote.js is required; Three.js and hls.js are needed only for the widgets that use them)

**2. Load the viewer** (it pulls widget code on demand):

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/immersive-media-spots@<VERSION>/viewer/+esm"></script>
```

**3. Use it:**

```html
<ims-viewer src-data="./product.json"></ims-viewer>
```

That's it. The viewer reads `imsType` from `product.json` and dynamically imports the right widget.

### Version pinning

Every data JSON can include a `version` field that locks the widget import to an exact library release. This guarantees that previously published pages keep working even after new IMS versions are released with breaking changes.

```jsonc
// product.json
{ "imsType": "spinner", "version": "1.7.1", ... }
```

The viewer resolves the CDN URL as `immersive-media-spots@1.7.1/spinner/+esm`. You can also override the version via the HTML attribute:

```html
<ims-viewer src-data="./product.json" version="1.7.1"></ims-viewer>
```

If neither is set, `latest` is used. For production deployments, always pin the version in your data files.

### Direct widget usage

Skip the viewer and load a specific widget directly:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/immersive-media-spots@<VERSION>/spinner/+esm"></script>

<ims-spinner src-data="./data.json" autoplay="true"></ims-spinner>
```

### npm

```bash
npm install immersive-media-spots
```

## Hypermedia Navigation

Combine `ims-viewer` with `ims-hotspots` to create connected experiences:

```html
<ims-viewer
  src-data="./exterior-spin.json"
  hotspots="./exterior-hotspots.json">
</ims-viewer>
```

Hotspots link widgets together — click a spot on a 360° product to open a detail gallery, then jump to a panoramic interior, all with animated back navigation. [→ Hotspots docs](./docs/hotspots.md)

- **Anchored hotspots** - attach a spot to an object in a panorama, on a 3D model or on a map, and it follows that object when the view moves ([docs](./docs/hotspots.md#anchors))
- **Navigation graph** - a button in the viewer toolbar opens a zoomable map of the story: its objects and the links between them ([docs](./docs/viewer.md#navigation-graph))

## Common Features

All widgets share a base architecture that provides:

- **Adaptive loading** — automatically selects the best resolution variant for the viewport and DPI
- **Lazy loading** — `lazy` attribute defers initialization until the element enters the viewport
- **Fullscreen** — native Fullscreen API with CSS fallback
- **Mobile-ready** — touch gestures, responsive sizing, pointer event support
- **CSS theming** — design tokens for toolbar, colors, spacing, and transitions
- **Keyboard access** — toolbars, volume sliders and hotspots work with Tab, Enter, Space and arrow keys
- **Plugin system** — extend lifecycle hooks with custom plugins ([→ plugins docs](./docs/plugins.md))
- **Events** — standard lifecycle events, such as `ims-ready` and `ims-error`, enabled with the `dispatchEvents` option ([→ events docs](./docs/events.md))
- **Attribute overrides** — override any JSON config property via HTML attributes; options you leave out use their documented defaults

## Documentation

- [All docs](./docs/)
- [Dependencies](./docs/dependencies.md) — import maps and CDN setup
- [Events](./docs/events.md) — lifecycle events reference
- [Fullscreen](./docs/fullscreen.md) — fullscreen API and CSS fallback
- [Plugins](./docs/plugins.md) — extending widgets with custom plugins

## Articles & Demos

- [Demo: Find the fault](https://rnd-pro.github.io/immersive-media-spots/demo/) - all widget types linked with hotspots in one `ims-viewer`
- [Concept details and live demo](https://rnd-pro.com/ims/)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT © [rnd-pro.com](https://rnd-pro.com)
