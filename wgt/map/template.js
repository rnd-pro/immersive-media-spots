import { html } from '@symbiotejs/symbiote';
export { ImsMapToolbar } from './ims-map-toolbar.js';

export const template = html`
<div ref="mapContainer"></div>
<details credit ${{'@hidden': '!credit'}}>
  <summary aria-labelledby="credit"></summary>
  <span id="credit" ${{innerHTML: 'credit'}}></span>
</details>
<ims-map-toolbar ref="toolbar"></ims-map-toolbar>
<slot></slot>
`;
