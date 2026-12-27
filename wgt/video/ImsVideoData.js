import { VERSION } from '../../lib/version.js';

export class ImsVideoData {
  // Common properties:
  imsType = 'video';
  version = VERSION;
  hideUi = false;
  autoplay = false;

  /** Shown by the player of YouTube, the options of other sources have no effect then */
  youtubeId = '';
  hlsSrc = '';
  hlsSubtitles = false;
  sources = [];
  tracks = [];
  coverUrl = '';
  showCover = true;
  dispatchEvents = false;
  /**
   * 
   * @param {Partial<ImsVideoData>} initObject 
   */
  constructor(initObject = {}) {
    Object.assign(this, initObject);
  }
}