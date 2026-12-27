import { html } from '@symbiotejs/symbiote';
export { ImsButton } from '../../lib/ims-button.js';
export { ImsRange } from '../../lib/ims-range.js';
export { ImsVideoToolbar } from './ims-video-toolbar.js';

export const template = html`
<div class="video-wrapper" ${{'@hidden': 'isYoutube'}}>
  <video 
    ref="video" 
    preload="metadata"
    crossorigin="anonymous">
  </video>
</div>
<div 
  class="progress"
  ref="progress"
  ${{onclick: 'progressClicked', '@hidden': 'isYoutube'}}>
  <div class="bar" ${{'style.width': 'progressCssWidth'}}></div>
</div>
<ims-video-toolbar ref="toolbar" ${{'@hidden': 'isYoutube'}}></ims-video-toolbar>
<div class="youtube" ${{'@hidden': '!isYoutube'}}>
  <div class="cover" ${{onclick: 'onPP', '@hidden': 'isPlayerOpen'}}>
    <img ref="cover" alt="" ${{'@src': 'coverSrc', '@hidden': '!coverSrc'}}>
    <ims-button icon="play"></ims-button>
  </div>
  <div class="player" ref="player" ${{'@hidden': '!isPlayerOpen'}}></div>
</div>
<slot ${{'@hidden': 'isPlayerOpen'}}></slot>
`;
