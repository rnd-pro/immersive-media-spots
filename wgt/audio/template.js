import { html } from '@symbiotejs/symbiote';
export { ImsAudioToolbar } from './ims-audio-toolbar.js';

export const template = html`
<img
  ref="cover"
  alt=""
  hidden
  ${{onload: 'onCoverLoad', onerror: 'onCoverError'}}>
<canvas ref="canvas"></canvas>
<ims-audio-toolbar></ims-audio-toolbar>
<slot></slot>`;
