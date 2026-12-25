# ims-audio

Audio player with waveform visualization.

## Tag

```html
<ims-audio src-data="path/to/data.json"></ims-audio>
```

## Attributes

| Attribute | Description |
|---|---|
| `src-data` | URL to JSON config |
| `lazy` | Enable lazy loading |
| `no-preloader` | Disable loading spinner |

## Widget Data (`ImsAudioData`)

```json
{
  "imsType": "audio",
  "autoplay": false,
  "loop": false,
  "waveformColor": "rgba(79, 195, 247, 0.4)",
  "progressColor": "rgba(79, 195, 247, 0.6)",
  "coverUrl": "./cover.jpg",
  "srcList": ["./audio-file.wav"]
}
```

### Properties

| Property | Type | Default | Description |
|---|---|---|---|
| `imsType` | `string` | `'audio'` | Widget type identifier |
| `srcList` | `string[]` | — | Audio file URL(s) |
| `autoplay` | `boolean` | `false` | Auto-play on load |
| `loop` | `boolean` | `false` | Loop playback |
| `waveformColor` | `string` | — | Waveform fill color |
| `progressColor` | `string` | — | Progress indicator color |
| `coverUrl` | `string` | — | Image behind the waveform and the toolbar. It is fitted into the widget, and without a height in CSS it sets the height of the widget. [Hotspots](./hotspots.md) are placed relative to it |
| `hideUi` | `boolean` | `false` | Hide toolbar |

## Public API

| Method | Description |
|---|---|
| `play()` | Start playback |
| `pause()` | Pause playback |
| `togglePlay()` | Toggle play/pause |
| `seek(seconds)` | Seek to position in seconds |
| `setVolume(val)` | Set volume (0–100) |
| `toggleMute()` | Toggle mute |

## Events

See [events.md](./events.md) for standard IMS lifecycle events.
