import { ImsBaseClass, ImsEvents } from '../../lib/ImsBaseClass.js';
import { ImsAudioData } from './ImsAudioData.js';
import { template } from './template.js';
import { styles } from './styles.js';
import { formatTime } from '../../lib/formatTime.js';
import { getPictureRect } from '../../lib/fitPicture.js';

export class ImsAudio extends ImsBaseClass {

  dataClass = ImsAudioData;

  /** @type {HTMLAudioElement} */
  #audio;
  /** @type {AudioContext} */
  #audioCtx;
  /** @type {AnalyserNode} */
  #analyser;
  /** @type {any} */
  #waveformData;
  #rafId;

  init$ = {
    ppIcon: 'play',
    currentTime: '00:00',
    totalTime: '00:00',
    volIcon: 'unmute',
    volumeValue: 100,

    togglePlay: () => {
      this.togglePlay();
    },

    toggleMute: () => {
      this.toggleMute();
    },

    onVolChange: (e) => {
      if (!this.#audio) return;
      let val = parseFloat(e.currentTarget.$.value);
      this.setVolume(val);
    },

    onCoverLoad: () => {
      this.ref.cover.hidden = false;
    },

    // The player works without the picture
    onCoverError: () => {
      this.#reportError(`Cover loading failed: ${this.srcData.coverUrl}`);
    },
  }

  /** @param {string} message */
  #reportError(message) {
    let error = new Error(message);
    this.onError(error);
    this.emit(ImsEvents.ERROR, { error });
  }

  /** Toggle play/pause */
  togglePlay() {
    if (!this.#audio) return;
    if (this.#audio.paused) {
      this.#audio.play();
    } else {
      this.#audio.pause();
    }
  }

  /** Start playback */
  play() {
    if (!this.#audio) return;
    this.#audio.play();
  }

  /** Pause playback */
  pause() {
    if (!this.#audio) return;
    this.#audio.pause();
  }

  /**
   * Seek to a position
   * @param {number} seconds
   */
  seek(seconds) {
    if (!this.#audio) return;
    this.#audio.currentTime = Math.max(0, Math.min(seconds, this.#audio.duration || 0));
  }

  /**
   * Set volume
   * @param {number} val - 0-100
   */
  setVolume(val) {
    if (!this.#audio) return;
    this.#audio.volume = Math.max(0, Math.min(val, 100)) / 100;
    this.$.volumeValue = val;
  }

  /** Toggle mute */
  toggleMute() {
    if (!this.#audio) return;
    this.#audio.muted = !this.#audio.muted;
    this.$.volIcon = this.#audio.muted ? 'mute' : 'unmute';
  }

  get hotspotState() {
    return { time: this.#audio?.currentTime ?? 0 };
  }

  get pictureRect() {
    let { cover } = this.ref;
    return cover ? getPictureRect(cover, {
      width: cover.naturalWidth,
      height: cover.naturalHeight,
    }) : null;
  }

  #initCover() {
    let { cover } = this.ref;
    let { coverUrl } = this.srcData;
    cover.hidden = true;
    if (coverUrl) {
      cover.src = coverUrl;
    } else {
      cover.removeAttribute('src');
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   */
  #drawWaveform(ctx, w, h) {
    this.#analyser.getFloatTimeDomainData(this.#waveformData);

    ctx.strokeStyle = this.srcData?.waveformColor || 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();

    let sliceWidth = w / this.#waveformData.length;
    let x = 0;
    for (let i = 0; i < this.#waveformData.length; i++) {
      let v = this.#waveformData[i];
      let y = (v + 1) / 2 * h;
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
      x += sliceWidth;
    }
    ctx.stroke();
  }

  #draw = () => {
    if (!this.canvas) return;
    let ctx = this.ctx2d;
    let w = this.canvas.width;
    let h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.#analyser) {
      this.#drawWaveform(ctx, w, h);
    }

    // Progress
    if (this.#audio?.duration) {
      let progress = this.#audio.currentTime / this.#audio.duration;
      ctx.fillStyle = this.srcData?.progressColor || 'rgba(79, 195, 247, 0.5)';
      ctx.fillRect(0, 0, w * progress, h);
    }
    this.onRender();

    this.#rafId = requestAnimationFrame(this.#draw);
  }

  /** Lazy init on a user gesture */
  #initAnalyser() {
    // Web Audio outputs silence for cross-origin media without CORS headers,
    // so such a source keeps playing directly, without the waveform
    if (this.#audioCtx || !this.#audio.crossOrigin) return;
    this.#audioCtx = new AudioContext();
    this.#analyser = this.#audioCtx.createAnalyser();
    this.#analyser.fftSize = 2048;
    this.#waveformData = new Float32Array(this.#analyser.frequencyBinCount);
    let source = this.#audioCtx.createMediaElementSource(this.#audio);
    source.connect(this.#analyser);
    this.#analyser.connect(this.#audioCtx.destination);
  }

  #seekHandler = (e) => {
    if (!this.#audio?.duration) return;
    let rect = this.canvas.getBoundingClientRect();
    let ratio = (e.clientX - rect.left) / rect.width;
    this.#audio.currentTime = ratio * this.#audio.duration;
  }

  init() {
    this.#dispose();
    this.#initCover();
    let audioSrc = this.srcData.srcList?.[0];
    if (!audioSrc) return;

    let audio = new Audio();
    this.#audio = audio;
    audio.crossOrigin = 'anonymous';
    audio.autoplay = !!this.srcData.autoplay;
    audio.loop = this.srcData.loop || false;

    audio.addEventListener('error', () => {
      if (audio !== this.#audio) return;
      if (audio.crossOrigin) {
        audio.crossOrigin = null;
        audio.src = audioSrc;
        return;
      }
      this.#reportError(`Audio loading failed: ${audioSrc}`);
    });

    audio.addEventListener('loadedmetadata', () => {
      this.$.totalTime = formatTime(audio.duration);
      this.$.progress = 100;
    });

    audio.addEventListener('timeupdate', () => {
      this.$.currentTime = formatTime(audio.currentTime);
    });

    audio.addEventListener('play', () => {
      this.$.ppIcon = 'pause';
      this.#initAnalyser();
      cancelAnimationFrame(this.#rafId);
      this.#draw();
    });

    for (let eventName of ['pause', 'ended']) {
      audio.addEventListener(eventName, () => {
        this.$.ppIcon = 'play';
        cancelAnimationFrame(this.#rafId);
      });
    }

    audio.src = audioSrc;

    this.canvas.addEventListener('click', this.#seekHandler);
    this.canvas.width = this.rect.width;
    this.canvas.height = 80;
  }

  onResize = () => {
    super.onResize();
    if (this.canvas) {
      this.canvas.width = this.rect.width;
    }
  }

  #dispose() {
    cancelAnimationFrame(this.#rafId);
    this.#audio?.pause();
    this.#audio = null;
    this.#audioCtx?.close();
    this.#audioCtx = null;
    this.#analyser = null;
  }

  destroyCallback() {
    super.destroyCallback();
    this.#dispose();
  }
}

ImsAudio.shadowStyles = styles;
ImsAudio.template = template;

ImsAudio.reg('ims-audio');

export { ImsAudioData };
export default ImsAudio;
