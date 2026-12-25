import ImsBaseClass from '../../lib/ImsBaseClass.js';
import { template } from './template.js';
import { styles } from './styles.js';
import { ImsVideoData } from './ImsVideoData.js';
import { formatTime } from '../../lib/formatTime.js';
import { getPictureRect } from '../../lib/fitPicture.js';

// /** @enum {String} */
// const ICO_MAP = {
//   PLAY: 'play',
//   PAUSE: 'pause',
//   VOL_ON: 'unmute',
//   VOL_OFF: 'mute',
//   CAP_ON: 'captions_on',
//   CAP_OFF: 'captions_off',
// };

const MEDIA_CHILD_ATTRIBUTES = {
  source: [
    'src',
    'type',
    'media',
  ],
  track: [
    'src',
    'kind',
    'srclang',
    'label',
    'default',
  ],
};

/**
 * Applies only the known attributes, so a config cannot add event handlers.
 *
 * @param {'source' | 'track'} tag
 * @param {Object<string, any>} desc
 */
function createMediaChild(tag, desc) {
  let el = document.createElement(tag);
  for (let name of MEDIA_CHILD_ATTRIBUTES[tag]) {
    let value = desc[name];
    if (value === true) {
      el.toggleAttribute(name, true);
    } else if (value) {
      el.setAttribute(name, value);
    }
  }
  return el;
}

export class ImsVideo extends ImsBaseClass {

  dataClass = ImsVideoData;

  #hls = null;
  #initId = 0;

  togglePlay() {
    if (this.#video.paused || this.#video.ended) {
      this.#video.play();
    } else {
      this.#video.pause();
    }
  }

  toggleCaptions() {
    if (this.$.capIcon === 'captions_off') {
      this.$.capIcon = 'captions_on';
      this.#video?.textTracks.length && (this.#video.textTracks[0].mode = 'showing');
      window.localStorage.setItem(ImsVideo.is + ':captions', '1');
    } else {
      this.$.capIcon = 'captions_off';
      this.#video?.textTracks.length && (this.#video.textTracks[0].mode = 'hidden');
      window.localStorage.removeItem(ImsVideo.is + ':captions');
    }
  }

  /** @param {boolean} muted */
  #setMuted(muted) {
    this.#video.muted = muted;
    this.$.volIcon = muted ? 'mute' : 'unmute';
    this.$.volumeDisabled = muted;
  }

  toggleSound() {
    this.#setMuted(!this.#video.muted);
  }

  setVolume(val) {
    window.localStorage.setItem(ImsVideo.is + ':volume', val);
    let volume = val ? val / 100 : 0;
    this.#video.volume = volume;
    this.$.volumeValue = val;
  }

  /** Start playback */
  play() {
    this.#video.play();
  }

  /** Pause playback */
  pause() {
    this.#video.pause();
  }

  /**
   * Seek to a position
   * @param {number} seconds
   */
  seek(seconds) {
    this.#video.currentTime = Math.max(0, Math.min(seconds, this.#video.duration || 0));
  }

  init$ = {
    src: '',
    ppIcon: 'play',
    volIcon: 'unmute',
    capIcon: 'captions_off',
    totalTime: '00:00',
    currentTime: '00:00',
    progressCssWidth: '0',
    noSubtitles: true,
    volumeDisabled: false,
    volumeValue: 100,
    onPP: () => {
      this.togglePlay();
    },
    onCap: () => {
      this.toggleCaptions();
    },
    onMute: () => {
      this.toggleSound();
    },
    onVolChange: (e) => {
      // TODO: cast range.value instead of range.$.value
      let val = parseFloat(e.currentTarget.$.value);
      this.setVolume(val);
    },
    progressClicked: (e) => {
      this.#video.currentTime = this.#video.duration * (e.offsetX / this.rect.width);
    },
  };

  #initTracks() {
    [...this.#video.textTracks].forEach((track) => {
      track.mode = 'hidden';
    });
    if (window.localStorage.getItem(ImsVideo.is + ':captions')) {
      this.toggleCaptions();
    }
  }

  #castAttributes() {
    if (this.hasAttribute('loop')) {
      this.#video.loop = true;
    }
    // The `muted` attribute of a media element has no effect after its creation
    if (this.hasAttribute('muted')) {
      this.#setMuted(true);
    }
  }

  async init() {
    let initId = ++this.#initId;
    this.#hls?.destroy();
    this.#hls = null;
    this.#video.removeAttribute('src');
    this.#video.poster = this.srcData.showCover ? this.srcData.coverUrl : '';
    this.#video.autoplay = !!this.srcData.autoplay;
    if (this.srcData.hlsSrc) {
      // A large library, loaded only for the videos that need it
      // @ts-expect-error
      let { Hls } = await import('hls.js/dist/hls.mjs');
      if (initId !== this.#initId) {
        return;
      }
      if (Hls.isSupported()) {
        this.#hls = new Hls();
        this.#hls.loadSource(this.srcData.hlsSrc);
        this.#hls.attachMedia(this.#video);
      } else {
        // Browsers without Media Source Extensions, such as older iOS, play HLS natively
        this.#video.src = this.srcData.hlsSrc;
      }
      this.$.noSubtitles = !this.srcData.hlsSubtitles;
    } else {
      let tracks = this.srcData.tracks || [];
      this.$.noSubtitles = !tracks.length;
      this.#video.replaceChildren(
        ...this.srcData.sources.map((desc) => createMediaChild('source', desc)),
        ...tracks.map((desc) => createMediaChild('track', desc)),
      );
      this.#video.load();
      this.#initTracks();
    }

    if (!this.srcData.hideUi) {
      this.setAttribute('controls', '');
    }
    this.$.progress = 100;
  }

  get hotspotState() {
    return { time: this.ref.video?.currentTime ?? 0 };
  }

  get pictureRect() {
    let video = this.#video;
    return video ? getPictureRect(video, {
      width: video.videoWidth,
      height: video.videoHeight,
    }) : null;
  }

  /**
   * @returns {HTMLVideoElement}
   */
  get #video() {
    return this.ref.video;
  }

  initCallback() {
    super.initCallback();

    this.#castAttributes();

    this.#video.addEventListener('play', () => {
      this.$.ppIcon = 'pause';
      this.setAttribute('playback', '');
    });

    this.#video.addEventListener('pause', () => {
      this.$.ppIcon = 'play';
      this.removeAttribute('playback');
    });

    this.#video.addEventListener('loadedmetadata', (e) => {
      this.$.currentTime = formatTime(this.#video.currentTime);
      this.$.totalTime = formatTime(this.#video.duration);
      if (!this.#video?.textTracks?.[0]?.cues) return;
      Array.from(this.#video.textTracks[0].cues).forEach((cue) => {
        // @ts-ignore
        cue.line = -3;
      });
    });

    this.#video.addEventListener('timeupdate', (e) => {
      let perc = Math.round(100 * (this.#video.currentTime / this.#video.duration));
      this.$.progressCssWidth = perc + '%';
      this.$.currentTime = formatTime(this.#video.currentTime);
    });

    let volume = window.localStorage.getItem(ImsVideo.is + ':volume');
    if (volume) {
      this.setVolume(parseFloat(volume));
    }
  }

  destroyCallback() {
    super.destroyCallback();
    this.#initId++;
    this.#hls?.destroy();
    this.#hls = null;
  }
}

ImsVideo.shadowStyles = styles;
ImsVideo.template = template;

ImsVideo.reg('ims-video');

export { ImsVideoData };
export default ImsVideo;
