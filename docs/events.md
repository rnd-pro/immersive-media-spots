# Events

IMS widgets emit standard lifecycle events via `CustomEvent`. The events are off by default. Turn them on in the config:

```json
{
  "dispatchEvents": true
}
```

Or with an attribute, which overrides the config:

```html
<ims-spinner src-data="data.json" dispatch-events></ims-spinner>
```

If the config itself fails to load, `ims-error` fires only with the attribute.

Up to version 1.3 the events fired regardless of this option. Pages that listen to them need to turn it on.

Events of `ims-hotspots` do not depend on this option (see [hotspots.md](./hotspots.md)).

## Event Types

| Event | Constant | Detail | Description |
|---|---|---|---|
| `ims-load` | `ImsEvents.LOAD` | `{ progress: number }` | The config is read, the media starts to load |
| `ims-ready` | `ImsEvents.READY` | `{ srcData }` | Widget initialized and ready |
| `ims-error` | `ImsEvents.ERROR` | `{ error }` | Loading or initialization error |
| `ims-resize` | `ImsEvents.RESIZE` | — | Widget resized |
| `ims-destroy` | `ImsEvents.DESTROY` | — | Widget removed from DOM |

## Usage

```js
import { ImsEvents } from 'immersive-media-spots';

let spinner = document.querySelector('ims-spinner');

spinner.addEventListener(ImsEvents.READY, (e) => {
  console.log('Widget ready:', e.detail.srcData);
});

spinner.addEventListener(ImsEvents.ERROR, (e) => {
  console.error('Widget error:', e.detail.error);
});
```
