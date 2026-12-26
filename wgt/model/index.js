import { ImsBaseClass, ImsEvents } from '../../lib/ImsBaseClass.js';
import { ImsModelData } from './ImsModelData.js';
import * as THREE from 'three';
import { template } from './template.js';
import { styles } from './styles.js';
import { projectPoint } from '../../lib/projectPoint.js';
import { castRay } from '../../lib/castRay.js';
import './ims-model-toolbar.js';

export class ImsModel extends ImsBaseClass {

  dataClass = ImsModelData;

  init$ = {
    onPlayPause: () => {
      this.#autoRotate = !this.#autoRotate;
      this.ref.toolbar.$.playStateIcon = this.#autoRotate ? 'pause' : 'play';
    },
  }

  /** @type {THREE.WebGLRenderer} */
  #renderer;
  /** @type {THREE.Scene} */
  #scene;
  /** @type {THREE.PerspectiveCamera} */
  #camera;
  /** @type {any} */
  #model;
  #autoRotate = true;
  #userInteracting = false;
  #pointerDownX = 0;
  #pointerDownY = 0;
  #rotationX = 0;
  #rotationY = 0;
  #startRotationX = 0;
  #startRotationY = 0;

  #animate = () => {
    if (this.#autoRotate && !this.#userInteracting && this.#model) {
      this.#model.rotation.y += 0.005;
      this.#rotationY = this.#model.rotation.y;
    }
    this.#renderer.render(this.#scene, this.#camera);
  }

  #onPointerDown = (e) => {
    if (!e.isPrimary) return;
    this.#userInteracting = true;
    this.#pointerDownX = e.clientX;
    this.#pointerDownY = e.clientY;
    this.#startRotationX = this.#rotationX;
    this.#startRotationY = this.#rotationY;
    document.addEventListener('pointermove', this.#onPointerMove);
    document.addEventListener('pointerup', this.#onPointerUp);
  }

  #onPointerMove = (e) => {
    if (!e.isPrimary || !this.#model) return;
    this.#rotationY = this.#startRotationY + (e.clientX - this.#pointerDownX) * 0.01;
    this.#rotationX = this.#startRotationX + (e.clientY - this.#pointerDownY) * 0.01;
    this.#rotationX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.#rotationX));
    this.#model.rotation.y = this.#rotationY;
    this.#model.rotation.x = this.#rotationX;
  }

  #onPointerUp = (e) => {
    if (!e.isPrimary) return;
    this.#userInteracting = false;
    document.removeEventListener('pointermove', this.#onPointerMove);
    document.removeEventListener('pointerup', this.#onPointerUp);
  }

  #onWheel = (e) => {
    e.preventDefault();
    let fov = this.#camera.fov + e.deltaY * 0.05;
    this.#camera.fov = THREE.MathUtils.clamp(fov, 10, this.srcData.fov || 45);
    this.#camera.updateProjectionMatrix();
  }

  onResize = () => {
    let rect = this.getBoundingClientRect();
    this.canvas.width = rect.width;
    this.canvas.height = rect.height;
    super.onResize();
    if (this.#renderer) {
      this.#renderer.setSize(rect.width, rect.height);
      this.#camera.aspect = rect.width / rect.height;
      this.#camera.updateProjectionMatrix();
    }
  }

  /**
   * @param {THREE.Scene} scene
   * @param {ArrayBuffer} buffer
   */
  async #loadGLTF(scene, buffer) {
    let { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    let loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.parse(buffer, '', (gltf) => {
        let model = gltf.scene;
        // Auto center and scale
        let box = new THREE.Box3().setFromObject(model);
        let center = box.getCenter(new THREE.Vector3());
        let size = box.getSize(new THREE.Vector3());
        let maxDim = Math.max(size.x, size.y, size.z);
        let scale = 2 / maxDim;
        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));
        scene.add(model);
        resolve(model);
      }, reject);
    });
  }

  /**
   * The model reflects this image. A failed load leaves the model as it is without the image.
   *
   * @param {any} scene
   */
  async #loadEnvironment(scene) {
    let { envMapUrl, envMapIntensity } = this.srcData;
    if (!envMapUrl) {
      return;
    }
    try {
      let texture = await new THREE.TextureLoader().loadAsync(envMapUrl);
      if (scene !== this.#scene) {
        texture.dispose();
        return;
      }
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      scene.environment = texture;
      scene.environmentIntensity = envMapIntensity;
    } catch {
      if (scene !== this.#scene) {
        return;
      }
      let error = new Error(`Environment image failed to load: ${envMapUrl}`);
      this.onError(error);
      this.emit(ImsEvents.ERROR, { error });
    }
  }

  async init() {
    this.#dispose();
    this.#renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
    });
    this.#renderer.setPixelRatio(window.devicePixelRatio);
    this.#renderer.setSize(this.rect.width, this.rect.height);

    if (this.srcData.bgColor) {
      this.#renderer.setClearColor(new THREE.Color(this.srcData.bgColor));
    } else {
      this.#renderer.setClearAlpha(0);
    }

    this.#scene = new THREE.Scene();
    this.#camera = new THREE.PerspectiveCamera(
      this.srcData.fov || 45,
      this.rect.width / this.rect.height,
      0.1,
      1000
    );
    // @ts-ignore - position exists on Object3D
    this.#camera.position.z = 3;

    // Lighting
    let ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.#scene.add(ambient);
    let directional = new THREE.DirectionalLight(0xffffff, 0.8);
    // @ts-ignore - position exists on Object3D
    directional.position.set(5, 5, 5);
    this.#scene.add(directional);
    let backLight = new THREE.DirectionalLight(0xffffff, 0.3);
    // @ts-ignore - position exists on Object3D
    backLight.position.set(-5, -3, -5);
    this.#scene.add(backLight);

    // The scene is replaced when the widget gets new data, and cleared when it is removed
    let scene = this.#scene;
    this.#loadEnvironment(scene);

    // Load model
    let modelUrl = this.srcData.srcList?.[0];
    if (modelUrl) {
      try {
        let resp = await fetch(modelUrl);
        if (!resp.ok) {
          throw new Error(`Model request failed with status ${resp.status}: ${modelUrl}`);
        }
        let buffer = await resp.arrayBuffer();
        let model = await this.#loadGLTF(scene, buffer);
        if (scene !== this.#scene) {
          return;
        }
        this.#model = model;
        this.#autoRotate = this.srcData.autoplay !== false;
        this.ref.toolbar.$.playStateIcon = this.#autoRotate ? 'pause' : 'play';
      } catch (err) {
        if (scene !== this.#scene) {
          return;
        }
        this.onError(err);
        this.emit(ImsEvents.ERROR, { error: err });
      }
    }

    this.#renderer.setAnimationLoop(this.#animate);

    this.style.touchAction = 'none';
    this.addEventListener('pointerdown', this.#onPointerDown);
    this.addEventListener('wheel', this.#onWheel);
    this.$.progress = 100;
  }

  get hotspotState() {
    let nx = ((this.#rotationX % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    let ny = ((this.#rotationY % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    return { rotationX: nx, rotationY: ny };
  }

  get pictureRect() {
    return this.canvas?.getBoundingClientRect() || null;
  }

  /**
   * @param {HotspotModelAnchor} anchor
   * @returns {{ x: number, y: number } | null}
   */
  getAnchorPosition({ point, normal }) {
    if (!this.#model) {
      return null;
    }
    let place = this.#model.localToWorld(new THREE.Vector3(...point));
    if (normal) {
      let direction = new THREE.Vector3(...normal).transformDirection(this.#model.matrixWorld);
      // @ts-ignore - position exists on Object3D
      let toCamera = this.#camera.position.clone().sub(place);
      if (direction.dot(toCamera) <= 0) {
        return null;
      }
    }
    return projectPoint(this.#camera, place);
  }

  /**
   * @param {{ x: number, y: number }} place - shares of the picture size
   * @returns {HotspotModelAnchor | null} null when there is no surface in this place
   */
  getAnchor(place) {
    let raycaster = this.#model && castRay(this.#camera, place);
    let hit = raycaster?.intersectObject(this.#model)[0];
    if (!hit) {
      return null;
    }
    let normal = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld));
    // Both sides of a double-sided surface can be seen
    if (normal.dot(raycaster.ray.direction) > 0) {
      normal.negate();
    }
    normal.transformDirection(this.#model.matrixWorld.clone().invert());
    let round = (/** @type {THREE.Vector3} */ { x, y, z }) => /** @type {[number, number, number]} */ ([x, y, z].map((value) => {
      return Number(value.toPrecision(5));
    }));
    return {
      point: round(this.#model.worldToLocal(hit.point.clone())),
      normal: round(normal),
    };
  }

  /** Reset camera to initial position */
  resetCamera() {
    this.#rotationX = 0;
    this.#rotationY = 0;
    if (this.#model) {
      this.#model.rotation.x = 0;
      this.#model.rotation.y = 0;
    }
    this.#camera.fov = this.srcData.fov || 45;
    // @ts-ignore - position exists on Object3D
    this.#camera.position.z = 3;
    this.#camera.updateProjectionMatrix();
  }

  /**
   * Set model rotation
   * @param {number} x - rotation around X axis in radians
   * @param {number} y - rotation around Y axis in radians
   */
  setRotation(x, y) {
    if (this.#model) {
      this.#model.rotation.x = x;
      this.#model.rotation.y = y;
      this.#rotationX = x;
      this.#rotationY = y;
    }
  }

  /** Toggle auto-rotation */
  toggleAutoRotate() {
    this.$.onPlayPause();
  }

  #dispose() {
    this.#renderer?.setAnimationLoop(null);
    this.#model?.traverse((/** @type {any} */ node) => {
      node.geometry?.dispose();
      for (let material of [node.material].flat()) {
        Object.values(material || {}).forEach((/** @type {any} */ value) => {
          value?.isTexture && value.dispose();
        });
        material?.dispose();
      }
    });
    this.#model = null;
    /** @type {any} */ (this.#scene)?.environment?.dispose();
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

ImsModel.shadowStyles = styles;
ImsModel.template = template;

ImsModel.reg('ims-model');

export { ImsModelData };
export default ImsModel;
