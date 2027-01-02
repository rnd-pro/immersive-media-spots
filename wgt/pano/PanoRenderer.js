/** One triangle that covers the canvas */
const CORNERS = new Float32Array([
  -1, -1,
  3, -1,
  -1, 3,
]);

const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec2 corner;
out vec2 place;

void main() {
  place = corner;
  gl_Position = vec4(corner, 0, 1);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp sampler2D;

in vec2 place;
uniform mat3 axes;
uniform vec2 lens;
uniform sampler2D picture;
out vec4 color;

const float PI = 3.141592653589793;

vec3 encodeSrgb(vec3 light) {
  return mix(light * 12.92, 1.055 * pow(light, vec3(1. / 2.4)) - .055, step(.0031308, light));
}

void main() {
  vec3 ray = normalize(axes * vec3(place * lens, 1));
  vec2 point = vec2(atan(ray.z, ray.x) / (2. * PI) + .5, atan(length(ray.xz), ray.y) / PI);
  // The mipmap by the angle between pixels: coordinates of the picture jump at its seam and poles
  float angle = max(length(dFdx(ray)), length(dFdy(ray)));
  float lod = log2(angle / PI * float(textureSize(picture, 0).y));
  color = vec4(encodeSrgb(textureLod(picture, point, lod).rgb), 1);
}`;

/**
 * @typedef {[number, number, number]} Vector
 */

/**
 * @param {number} degrees
 * @returns {[number, number]} sine and cosine
 */
function getSinCos(degrees) {
  let angle = degrees * Math.PI / 180;
  return [
    Math.sin(angle),
    Math.cos(angle),
  ];
}

/**
 * Directions of the camera: right, up and forward
 *
 * @param {number} yaw
 * @param {number} pitch
 * @returns {[Vector, Vector, Vector]}
 */
function getAxes(yaw, pitch) {
  let [sinYaw, cosYaw] = getSinCos(yaw);
  let [sinPitch, cosPitch] = getSinCos(pitch);
  return [
    [-sinYaw, 0, cosYaw],
    [-cosYaw * sinPitch, cosPitch, -sinYaw * sinPitch],
    [cosYaw * cosPitch, sinPitch, sinYaw * cosPitch],
  ];
}

/** Draws a 360° picture around the camera. Angles are in degrees, the image center is at 0 */
export class PanoRenderer {

  /** @type {HTMLCanvasElement} */
  #canvas;
  /** @type {WebGL2RenderingContext} */
  #gl;
  /** @type {WebGLProgram} */
  #program;
  /** @type {WebGLBuffer} */
  #buffer;
  /** @type {WebGLTexture} */
  #texture = null;
  /** @type {HTMLImageElement} */
  #image = null;
  /** The view of the last drawn frame */
  #axes = getAxes(0, 0);
  /** Half of the view at the distance of 1: to the right and up */
  #lens = [
    1,
    1,
  ];

  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.#canvas = canvas;
    this.#gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
    });
    if (!this.#gl) {
      throw new Error('WebGL 2 is not available');
    }
    this.#createProgram();
    canvas.addEventListener('webglcontextlost', this.#onContextLost);
    canvas.addEventListener('webglcontextrestored', this.#onContextRestored);
  }

  /**
   * The browser restores only the contexts with the prevented event
   *
   * @param {Event} e
   */
  #onContextLost = (e) => {
    e.preventDefault();
  };

  #onContextRestored = () => {
    // It was lost together with the context
    this.#texture = null;
    this.#createProgram();
    if (this.#image) {
      this.#createTexture();
    }
  };

  #createProgram() {
    let gl = this.#gl;
    let program = gl.createProgram();
    for (let [type, source] of /** @type {[number, string][]} */ ([
      [gl.VERTEX_SHADER, VERTEX_SHADER],
      [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
    ])) {
      let shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Panorama shader failed: ${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);
    this.#program = program;
    this.#buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#buffer);
    gl.bufferData(gl.ARRAY_BUFFER, CORNERS, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  #createTexture() {
    let gl = this.#gl;
    gl.deleteTexture(this.#texture);
    this.#texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.#texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, this.#fitImage());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Devices have different limits for the size of a picture */
  #fitImage() {
    let { naturalWidth, naturalHeight } = this.#image;
    let scale = this.#gl.getParameter(this.#gl.MAX_TEXTURE_SIZE) / Math.max(naturalWidth, naturalHeight);
    if (!(scale < 1)) {
      return this.#image;
    }
    let canvas = document.createElement('canvas');
    canvas.width = Math.floor(naturalWidth * scale);
    canvas.height = Math.floor(naturalHeight * scale);
    canvas.getContext('2d').drawImage(this.#image, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  /** @param {HTMLImageElement} image */
  setImage(image) {
    this.#image = image;
    this.#createTexture();
  }

  /**
   * @param {number} yaw
   * @param {number} pitch
   * @param {number} fov - vertical angle of the view
   */
  render(yaw, pitch, fov) {
    let gl = this.#gl;
    let { width, height } = this.#canvas;
    let [sin, cos] = getSinCos(fov / 2);
    this.#axes = getAxes(yaw, pitch);
    this.#lens = [
      sin / cos * width / height,
      sin / cos,
    ];
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.#texture) {
      return;
    }
    gl.viewport(0, 0, width, height);
    gl.uniformMatrix3fv(gl.getUniformLocation(this.#program, 'axes'), false, this.#axes.flat());
    gl.uniform2fv(gl.getUniformLocation(this.#program, 'lens'), this.#lens);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /**
   * @param {number} yaw
   * @param {number} pitch
   * @returns {{ x: number, y: number } | null} - shares of the picture size, null for a point outside of the picture
   */
  getPlace(yaw, pitch) {
    let [, , direction] = getAxes(yaw, pitch);
    let [right, up, depth] = this.#axes.map((axis) => axis.reduce((sum, value, i) => sum + value * direction[i], 0));
    let x = right / depth / this.#lens[0];
    let y = up / depth / this.#lens[1];
    let isVisible = depth > 0 && Math.abs(x) <= 1 && Math.abs(y) <= 1;
    return isVisible ? {
      x: (x + 1) / 2,
      y: (1 - y) / 2,
    } : null;
  }

  /**
   * The reverse of `getPlace()`
   *
   * @param {{ x: number, y: number }} place
   */
  getAngles(place) {
    let right = (place.x * 2 - 1) * this.#lens[0];
    let up = (1 - place.y * 2) * this.#lens[1];
    let [x, y, z] = [0, 1, 2].map((i) => this.#axes[0][i] * right + this.#axes[1][i] * up + this.#axes[2][i]);
    return {
      yaw: Math.atan2(z, x) * 180 / Math.PI,
      pitch: Math.asin(y / Math.hypot(x, y, z)) * 180 / Math.PI,
    };
  }

  destroy() {
    this.#canvas.removeEventListener('webglcontextlost', this.#onContextLost);
    this.#canvas.removeEventListener('webglcontextrestored', this.#onContextRestored);
    this.#gl.deleteTexture(this.#texture);
    this.#gl.deleteBuffer(this.#buffer);
    this.#gl.deleteProgram(this.#program);
  }
}
