# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- `ims-pano` draws panoramas with its own small renderer and no longer loads three.js, which is about 156 KB less for visitors. Only `ims-model` needs `three` in the import map
- `ims-pano` uses `variants`: it loads the picture that fits the widget and the screen, and a larger one only when the visitor zooms in or the widget grows. Before, it always loaded the largest picture. Without `variants` it still does

## [1.7.2] - 2026-12-29

### Security
- `javascript:` links in the `url` of hotspots and map markers are not opened: they ran code in the page. Other links work as before
- `api` of map markers calls only the methods of `ims-map` itself. Inherited methods, such as `insertAdjacentHTML`, could add HTML that runs code
- `ims-viewer` does not accept paths in `version` and `imsType` of a config: they could load code from another package

### Changed
- `ims-map` contains the Leaflet styles and no longer loads them from a CDN, so it also works on pages without access to it

## [1.7.1] - 2026-12-27

### Fixed
- `ims-video`: the subtitles in `tracks` are shown for HLS videos too, they were ignored together with `hlsSrc`

## [1.7.0] - 2026-12-27

### Added
- `ims-video` shows YouTube videos: `youtubeId` in the config. The cover with a play button comes first, and YouTube is asked for the player only after a click. The cover returns at the end of the video. Hotspots are placed on the cover
- `ims-viewer`: while a YouTube video is open, the toolbar is a bar above the player with a button that returns to the cover

## [1.6.0] - 2026-12-26

### Added
- `ims-map`: hotspots can be attached to a place with `anchor: { lat, lng }`. They follow it when the map is moved or zoomed
- `getAnchor({ x, y })` in `ims-pano`, `ims-model` and `ims-map` returns the `anchor` for a place of the picture, for editors of hotspots

### Changed
- `ims-viewer`: the navigation graph opens in full on any screen. The wheel or a pinch zooms it, and dragging moves it
- No tap highlight on touch screens in all widgets

### Fixed
- `ims-video`: captions stay above the toolbar in small players, also with several lines and when they load late. Positions set in the captions file are kept

## [1.5.0] - 2026-12-26

### Added
- `ims-viewer`: navigation graph. A new toolbar button opens an overlay with the IMS objects of the story, their types and the links between them. Every newly opened object adds its hotspots and map markers

### Changed
- `ims-viewer` shows its toolbar with the navigation graph button already at the start of a story, before the back and home buttons appear

## [1.4.1] - 2026-12-25

### Fixed
- `ims-pano` is ready, and shows its hotspots, only when the image is loaded. A failed image is reported as an error

## [1.4.0] - 2026-12-25

### Changed

These changes can affect existing pages:

- Lifecycle events, such as `ims-ready` and `ims-error`, fire only when they are turned on with `dispatchEvents: true` in the config or with the `dispatch-events` attribute. Before, they always fired. Events of `ims-hotspots` work as before.
- `ims-load` fires after the config is read, not before.
- Options that are left out of a config use the documented defaults.
- These options were declared but had no effect, and now they work: `isCycled` and `motionBlur` in `ims-spinner`, `startPosition` in `ims-pano`, `filters` in `ims-diff`, `showCover` in `ims-video`, `envMapIntensity` in `ims-model` (together with the new `envMapUrl`).
- Default values in the config classes match the docs and the widgets: `showCover` is `false` for the spinner and `true` for the video, `fov` is `80` for the panorama, `hlsSubtitles` is `false` for the video. This matters only for code that creates configs from these classes.
- Hotspots of the spinner, gallery, comparison and video are placed relative to the picture, as documented, not to the widget. Spots move if the widget has another shape than its picture and their `x` and `y` were chosen to fit that shape.
- HTML in map marker labels is shown as text.
- Map popups look like hotspots and use their `--ims-hotspot-*` tokens. The whole popup is clickable and has an `ims-button` instead of the "→" link. The "×" button is gone: a click on the map, another click on the marker or the Esc key closes the popup.
- `sources` and `tracks` of `ims-video` accept only the attributes listed in the docs.
- `ims-map` shows the OpenStreetMap credit behind an "i" button, also when `hideUi` is on.
- `ims-viewer` stretches the loaded widget to its own size. Only `ims-audio` looks different, the other widgets already filled the viewer. The waveform of `ims-audio` without a cover takes the full height of the widget.
- Hotspots are native buttons. A toolbar button keeps the focus after a click, so the Space key presses it again instead of toggling the spinner.
- hls.js is loaded only for videos with `hlsSrc`.
- The npm package contains only the library, types and docs. Tests, test pages and sample data are no longer published.
- Dependencies: Symbiote.js 3.13.2, three 0.188, hls.js 1.7.5. If your import map pins older versions, see `docs/dependencies.md`.
- Metallic parts of 3D models look lighter, because three 0.188 reflects ambient light on them.

### Added
- Keyboard access: toolbar buttons, volume sliders and hotspots work with Tab, Enter, Space and arrow keys, with a visible focus outline (`--ims-focus-outline`)
- `ims-hotspots`: `anchor` option for `ims-pano` and `ims-model`. The spot stays on its object when the view is turned, tilted or zoomed
- `ims-audio`: `coverUrl` option, an image behind the waveform and the toolbar. Hotspots are placed relative to it
- `ims-map`: `attribution` option for the credits of other tile providers
- `ims-model`: `envMapUrl` option, a panorama image that the model reflects
- `ims-diff`: toolbar button and `toggleFilters()` method to compare filtered and original images

### Fixed
- Bundlers no longer drop the widget registration when they remove unused code
- Leaving fullscreen with Esc or a system gesture restores the widget, and `ims-video` fills the screen where native fullscreen is not available
- `autoplay` works with slowly loading spinner frames, with `no-preloader` and from the video config
- Hotspots stay on their objects in fullscreen and in widgets with another shape than the picture
- A slow drag turns the spinner, and turning over the first frame does not skip a frame
- A resize does not resume a paused spinner or stop a playing one, and the gallery loads a larger image when it needs one
- `src-data` can be changed after the first load, and an outdated response does not replace a newer one
- `hideUi` hides the toolbar in all widgets, and an empty boolean attribute turns the option on
- `ims-diff` covers its full area with images of different sizes and stays usable when one of them fails to load
- The watermark plugin stays visible after a redraw
- Audio files from servers without CORS headers are not silent
- The volume slider and the mute button match the state of the player
- The video timer starts from zero in time zones with a half-hour offset
- A double click on a navigation hotspot opens one widget
- Pressing Space in a page input does not toggle the spinner
- Failed requests are reported with their HTTP status

## [1.0.0] - 2026-03-23

### Added
- Package exports map for clean subpath imports
- `.npmignore` to reduce published package size
- CSS custom properties design system for theming
- TypeScript type definitions for all public APIs and data classes

### Fixed
- README importmap version mismatch (Symbiote.js 2.x → 3.x)

## [0.2.2] - 2024-12-01

### Added
- `ims-video` widget with HLS support, captions, and customizable controls
- `ims-viewer` universal component with dynamic CDN loading
- `ims-diff` image comparison widget
- `ims-gallery` interactive image gallery
- `ims-pano` 360° panorama viewer
- `ims-spinner` 360° object viewer
- Adaptive content loading and DPI support
- Full-screen display mode
- Data-to-image steganographic encoding utilities
- Mobile device compatibility
