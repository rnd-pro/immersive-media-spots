# ims-video

Video player with HLS support, captions, and custom controls. It also shows YouTube videos.

## Tag

```html
<ims-video src-data="path/to/data.json"></ims-video>
```

## Attributes

| Attribute | Description |
|---|---|
| `src-data` | URL to JSON config |
| `lazy` | Enable lazy loading |
| `no-preloader` | Disable loading spinner |
| `autoplay` | Auto-play (passed to video element) |
| `loop` | Loop playback (passed to video element) |
| `muted` | Start muted (passed to video element) |

## Widget Data (`ImsVideoData`)

```json
{
  "imsType": "video",
  "autoplay": false,
  "hlsSrc": "https://example.com/video/manifest/video.m3u8",
  "sources": [
    { "label": "HQ", "src": "https://example.com/video/hq.mp4", "type": "video/mp4" },
    { "label": "LQ", "src": "https://example.com/video/lq.mp4", "type": "video/mp4" }
  ],
  "tracks": [
    { "kind": "subtitles", "src": "./subtitles.vtt", "srclang": "en", "label": "EN" }
  ],
  "coverUrl": "https://example.com/video/thumbnail.jpg",
  "showCover": true
}
```

### Properties

| Property | Type | Default | Description |
|---|---|---|---|
| `imsType` | `string` | `'video'` | Widget type identifier |
| `youtubeId` | `string` | — | ID of a YouTube video, see [below](#youtube-videos) |
| `sources` | `object[]` | — | Video source descriptors (`{ src, type, media }`) |
| `hlsSrc` | `string` | — | HLS stream URL |
| `hlsSubtitles` | `boolean` | `false` | Enable HLS subtitles |
| `tracks` | `object[]` | — | Text track descriptors (`{ src, kind, srclang, label, default }`). With `hlsSrc` they are shown instead of the subtitles in the stream |
| `coverUrl` | `string` | — | Poster image URL |
| `showCover` | `boolean` | `true` | Show the poster image before playback |
| `hideUi` | `boolean` | `false` | Hide custom controls |
| `autoplay` | `boolean` | `false` | Auto-play config |

## YouTube videos

```json
{
  "imsType": "video",
  "youtubeId": "VIDEO_ID",
  "coverUrl": "https://example.com/video/cover.jpg"
}
```

- The cover with a play button is shown first. The page asks YouTube for the player only after a click, from `youtube-nocookie.com`. No script of YouTube runs on the page.
- After the end of the video the cover comes back.
- YouTube does not allow anything in front of its player. So the toolbar of the widget is not shown, and hotspots are placed on the cover and hidden while the player is open. In `ims-viewer` the toolbar becomes a bar above the player, with a button that returns to the cover.
- Only `coverUrl`, `showCover`, `version` and `dispatchEvents` have an effect together with `youtubeId`. `play()`, `pause()`, `seek()` and `togglePlay()` control the player, `closePlayer()` returns to the cover.
- YouTube needs a player of at least 200 x 200 pixels, and a page that sends its address: `Referrer-Policy: no-referrer` leads to an error in the player.
- Some browsers, such as Safari, can ask for a second click in the player.

## Public API

| Method | Description |
|---|---|
| `play()` | Start playback |
| `pause()` | Pause playback |
| `seek(seconds)` | Seek to position in seconds |
| `togglePlay()` | Toggle play/pause |
| `closePlayer()` | Return from the player of YouTube to the cover |
| `toggleCaptions()` | Toggle captions on/off |
| `toggleSound()` | Toggle mute |
| `setVolume(val)` | Set volume (0–100) |

## Events

See [events.md](./events.md) for standard IMS lifecycle events.
