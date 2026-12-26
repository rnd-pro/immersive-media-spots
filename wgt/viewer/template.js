import { html } from '@symbiotejs/symbiote';
export { ImsViewerToolbar } from './ims-viewer-toolbar.js';
export { ImsViewerGraph } from './ims-viewer-graph.js';

export const template = html`
<slot></slot>
<ims-viewer-toolbar ref="toolbar"></ims-viewer-toolbar>
<ims-viewer-graph></ims-viewer-graph>
`;
