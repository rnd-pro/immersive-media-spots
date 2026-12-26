import { ImsBaseClass, ImsEvents } from '../../lib/ImsBaseClass.js';
import { ImsPanoData } from './ImsPanoData.js';
import * as THREE from 'three';
import { template } from './template.js';
import { styles } from './styles.js';
import { imsCtxName } from '../../lib/imsCtxName.js';
import { projectPoint } from '../../lib/projectPoint.js';
import { castRay } from '../../lib/castRay.js';

export class ImsPano extends ImsBaseClass {

  dataClass = ImsPanoData;

  init$ = {
    manual: false,
    onPlayPause: () => {
      this.$.manual = !this.$.manual;
      this.ref.toolbar.$.playStateIcon = this.$.manual ? 'play' : 'manual';
    },
  }

  /** @type {THREE.WebGLRenderer} */
  #renderer;

  /** @type {THREE.Scene} */
  #scene;

  /** @type {THREE.PerspectiveCamera} */
  #camera;

  /** @type {THREE.Mesh} */
  #pano;

  #userInteracting = false;
  #onPointerDownMouseX = 0;
  #onPointerDownMouseY = 0;
  #lon = 0;
  #lat = 0;

  /**
   * A point of the sphere around the camera
   *
   * @param {number} lon
   * @param {number} lat
   */
  #getPoint(lon, lat) {
    let phi = THREE.MathUtils.degToRad(90 - lat);
    let theta = THREE.MathUtils.degToRad(lon);
    return new THREE.Vector3(
      500 * Math.sin(phi) * Math.cos(theta),
      500 * Math.cos(phi),
      500 * Math.sin(phi) * Math.sin(theta),
    );
  }

  #animate = () => {
    if (!(this.#userInteracting || this.$.manual)) {
      this.#lon += 0.1;
    }

    this.#lat = Math.max( -85, Math.min(85, this.#lat));
    this.#camera.lookAt(this.#getPoint(this.#lon, this.#lat));
    this.#renderer.render(this.#scene, this.#camera);
  }

  #onPointerMove = (e) =>{
    if (!e.isPrimary) return;
    this.#lon = ( this.#onPointerDownMouseX - e.clientX ) * 0.1 + this.#onPointerDownLon;
    this.#lat = ( e.clientY - this.#onPointerDownMouseY ) * 0.1 + this.#onPointerDownLat;
  }

  #onPointerUp = (e) => {
    if (!e.isPrimary) return;
    this.#userInteracting = false;
    document.removeEventListener('pointermove', this.#onPointerMove);
    document.removeEventListener('pointerup', this.#onPointerUp);
  }

  #onPointerDownLon = 0;
  #onPointerDownLat = 0;
  #onPointerDown = (e) => {
    if (!e.isPrimary) return;

    this.#userInteracting = true;

    this.#onPointerDownMouseX = e.clientX;
    this.#onPointerDownMouseY = e.clientY;

    this.#onPointerDownLon = this.#lon;
    this.#onPointerDownLat = this.#lat;

    document.addEventListener('pointermove', this.#onPointerMove);
    document.addEventListener('pointerup', this.#onPointerUp);
  }

  #onDocumentMouseWheel = (e) => {
    if (!this.$[imsCtxName + '/fullscreen']) {
      return;
    }
    e.preventDefault();
    let fov = this.#camera.fov + e.deltaY * 0.05;
    this.#camera.fov = THREE.MathUtils.clamp(fov, 10, this.srcData.fov || 80);
    this.#camera.updateProjectionMatrix();
  }

  onResize = () => {
    let rect = this.getBoundingClientRect();
    this.canvas.width = rect.width;
    this.canvas.height = rect.height;
    super.onResize();
    if (!this.#renderer) {
      return;
    }
    this.#renderer.setSize(rect.width, rect.height);
    this.#camera.aspect = rect.width / rect.height;
    this.#camera.fov = this.srcData.fov || 80;
    this.#camera.updateProjectionMatrix();
  }

  async init() {
    this.#dispose();
    this.#renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
    });
    // The scene is replaced when the widget gets new data, and cleared when it is removed
    let scene = new THREE.Scene();
    this.#scene = scene;
    this.#camera = new THREE.PerspectiveCamera(this.srcData.fov || 80, this.rect.width / this.rect.height, 1, 1100 );
    // The position is a percentage of the image width, and the image center is at 0 degrees
    this.lookAt((this.srcData.startPosition - 50) * 3.6, 0);
    this.#renderer.setPixelRatio(window.devicePixelRatio);
    this.#renderer.setSize(this.rect.width, this.rect.height);
    if (this.srcData.autoplay) {
      this.ref.toolbar.$.playStateIcon = 'manual';
    } else {
      this.$.manual = true;
      this.ref.toolbar.$.playStateIcon = 'play';
    }
    this.style.touchAction = 'none';
    this.addEventListener('pointerdown', this.#onPointerDown);
    this.addEventListener('wheel', this.#onDocumentMouseWheel);

    let imageUrl = this.srcData.srcList[0];
    let texture = await new THREE.TextureLoader().loadAsync(imageUrl).catch(() => null);
    if (scene !== this.#scene) {
      texture?.dispose();
      return;
    }
    if (texture) {
      this.#pano = this.#createSphere(texture);
      scene.add(this.#pano);
    } else {
      let error = new Error(`Panorama image failed to load: ${imageUrl}`);
      this.onError(error);
      this.emit(ImsEvents.ERROR, { error });
    }
    this.#renderer.setAnimationLoop(this.#animate);
    this.$.progress = 100;
  }

  /** @param {THREE.Texture} texture */
  #createSphere(texture) {
    let geometry = new THREE.SphereGeometry(500, 60, 40);
    geometry.scale(-1, 1, 1);
    geometry.rotateY(THREE.MathUtils.degToRad(180));
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      map: texture,
    }));
  }

  get hotspotState() {
    return { yaw: ((this.#lon % 360) + 360) % 360, pitch: this.#lat };
  }

  get pictureRect() {
    return this.canvas?.getBoundingClientRect() || null;
  }

  /**
   * @param {HotspotPanoAnchor} anchor
   * @returns {{ x: number, y: number } | null}
   */
  getAnchorPosition({ yaw, pitch }) {
    return this.#camera ? projectPoint(this.#camera, this.#getPoint(yaw, pitch)) : null;
  }

  /**
   * @param {{ x: number, y: number }} place - shares of the picture size
   * @returns {HotspotPanoAnchor | null}
   */
  getAnchor(place) {
    if (!this.#camera) {
      return null;
    }
    let { x, y, z } = castRay(this.#camera, place).ray.direction;
    let getDegrees = (/** @type {number} */ angle) => Number(THREE.MathUtils.radToDeg(angle).toFixed(2));
    return {
      yaw: getDegrees(Math.atan2(z, x)),
      pitch: getDegrees(Math.asin(y)),
    };
  }

  /**
   * Set the camera look direction
   * @param {number} lon - longitude in degrees
   * @param {number} lat - latitude in degrees
   */
  lookAt(lon, lat) {
    this.#lon = lon;
    this.#lat = lat;
  }

  /**
   * Set the field of view
   * @param {number} deg - FOV in degrees
   */
  setFov(deg) {
    this.#camera.fov = THREE.MathUtils.clamp(deg, 10, this.srcData.fov || 80);
    this.#camera.updateProjectionMatrix();
  }

  /** Toggle auto-rotation */
  toggleAutoRotate() {
    this.$.onPlayPause();
  }

  #dispose() {
    this.#renderer?.setAnimationLoop(null);
    this.#pano?.geometry.dispose();
    this.#pano?.material.map?.dispose();
    this.#pano?.material.dispose();
    this.#pano = null;
    this.#scene = null;
    this.#renderer?.dispose();
  }

  destroyCallback() {
    super.destroyCallback();
    this.#dispose();
    document.removeEventListener('pointermove', this.#onPointerMove);
    document.removeEventListener('pointerup', this.#onPointerUp);
  }
}

ImsPano.shadowStyles = styles;
ImsPano.template = template;

ImsPano.reg('ims-pano');

export default ImsPano;