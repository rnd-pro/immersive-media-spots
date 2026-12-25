import { test, expect } from '@playwright/test';
import { FIXTURE_ORIGIN, imageList, openFixture } from './fixtures.js';

const RED = '255,0,0,255';
const GREEN = '0,255,0,255';
const TRANSPARENT = '0,0,0,0';

test.describe('dispatchEvents', () => {

  test('lifecycle events fire only when the config or the attribute turns them on', async ({ page }) => {
    let srcList = imageList(2);
    await openFixture(page, {
      widgets: [
        'gallery',
        'viewer',
      ],
      body: `<script>
          window.imsEvents = {};
          ['ims-load', 'ims-ready', 'ims-error'].forEach((type) => {
            document.addEventListener(type, (e) => {
              (window.imsEvents[e.target.id] ??= []).push(type);
            });
          });
        </script>
        <ims-gallery id="off" src-data="off.json"></ims-gallery>
        <ims-gallery id="config" src-data="on.json"></ims-gallery>
        <ims-gallery id="attribute" src-data="off.json" dispatch-events></ims-gallery>
        <ims-gallery id="attribute-off" src-data="on.json" dispatch-events="false"></ims-gallery>
        <ims-gallery id="missing" src-data="missing.json"></ims-gallery>
        <ims-gallery id="missing-attribute" src-data="missing.json" dispatch-events></ims-gallery>
        <ims-viewer id="viewer" src-data="on.json" url-template="/missing/{{imsType}}.js"></ims-viewer>`,
      data: {
        'off.json': { imsType: 'gallery', srcList },
        'on.json': { imsType: 'gallery', dispatchEvents: true, srcList },
      },
    });
    for (let id of ['off', 'config', 'attribute', 'attribute-off']) {
      await page.waitForSelector(`#${id}[active]`);
    }
    await expect.poll(() => page.evaluate(() => window['imsEvents'])).toEqual({
      'config': ['ims-load', 'ims-ready'],
      'attribute': ['ims-load', 'ims-ready'],
      'missing-attribute': ['ims-error'],
      'viewer': ['ims-error'],
    });
  });

});

test.describe('ims-spinner options', () => {

  /** @param {import('@playwright/test').Page} page */
  function getFrame(page) {
    return page.evaluate(() => /** @type {any} */ (document.querySelector('ims-spinner')).currentFrame);
  }

  test('without isCycled the playback and the dragging stop at the ends', async ({ page }) => {
    await openFixture(page, {
      widgets: ['spinner'],
      body: '<ims-spinner src-data="data.json"></ims-spinner>',
      data: {
        'data.json': { imsType: 'spinner', isCycled: false, autoplay: true, speed: 20, srcList: imageList(20) },
      },
    });
    await expect.poll(() => getFrame(page)).toBe(19);
    await page.waitForTimeout(200);
    expect(await getFrame(page)).toBe(19);

    let restartedFrom = await page.evaluate(() => {
      /** @type {any} */
      let spinner = document.querySelector('ims-spinner');
      spinner.play();
      return spinner.currentFrame;
    });
    expect(restartedFrom).toBe(0);
    await expect.poll(() => getFrame(page)).toBe(19);

    let { x, y } = await page.locator('ims-spinner').boundingBox();
    let drag = async (from, to) => {
      await page.mouse.move(x + from, y + 50);
      await page.mouse.down();
      await page.mouse.move(x + to, y + 50, { steps: 4 });
      await page.waitForTimeout(100);
      let frame = await getFrame(page);
      await page.mouse.up();
      await page.waitForTimeout(400);
      return [frame, await getFrame(page)];
    };
    expect(await drag(20, 380)).toEqual([19, 19]);
    await drag(380, 20);
    expect(await drag(380, 20)).toEqual([0, 0]);
  });

  for (let invertDirection of [false, true]) {
    test(`a cycled playback goes round, invertDirection: ${invertDirection}`, async ({ page }) => {
      await openFixture(page, {
        widgets: ['spinner'],
        body: '<ims-spinner src-data="data.json"></ims-spinner>',
        data: {
          'data.json': { imsType: 'spinner', invertDirection, autoplay: true, speed: 20, srcList: imageList(3) },
        },
      });
      await page.waitForSelector('ims-spinner[active]');
      let frames = await page.evaluate(async () => {
        /** @type {any} */
        let spinner = document.querySelector('ims-spinner');
        let frames = [];
        let start = Date.now();
        while (Date.now() - start < 600) {
          if (frames.at(-1) !== spinner.currentFrame) {
            frames.push(spinner.currentFrame);
          }
          await new Promise(requestAnimationFrame);
        }
        return frames.join('');
      });
      expect(frames).toContain(invertDirection ? '210210' : '012012');
    });
  }

  test('motionBlur blends moving frames and gets sharp after the stop', async ({ page }) => {
    await openFixture(page, {
      widgets: ['spinner'],
      body: '<ims-spinner src-data="data.json"></ims-spinner>',
      data: {
        'data.json': { imsType: 'spinner', motionBlur: true, srcList: imageList(3) },
      },
    });
    let readPixel = (frame) => page.evaluate((frame) => {
      /** @type {any} */
      let spinner = document.querySelector('ims-spinner');
      if (frame !== undefined) {
        spinner.goToFrame(frame);
      }
      return [...spinner.ctx2d.getImageData(10, 10, 1, 1).data].join();
    }, frame);
    await expect.poll(() => readPixel()).toBe(RED);
    let [red, green, blue, alpha] = (await readPixel(1)).split(',').map(Number);
    expect(red).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(90);
    expect(blue).toBe(0);
    expect(alpha).toBeGreaterThan(250);
    await expect.poll(() => readPixel()).toBe(GREEN);
  });

});

test('ims-pano opens at startPosition, a percentage of the image width', async ({ page }) => {
  await openFixture(page, {
    widgets: ['pano'],
    body: ['center', 'right', 'left'].map((name) => {
      return `<ims-pano id="${name}" src-data="${name}.json"></ims-pano>`;
    }).join('\n'),
    data: {
      'center.json': { imsType: 'pano', srcList: imageList(1) },
      'right.json': { imsType: 'pano', startPosition: 75, srcList: imageList(1) },
      'left.json': { imsType: 'pano', startPosition: 25, srcList: imageList(1) },
    },
  });
  await expect.poll(() => page.evaluate(() => {
    return [...document.querySelectorAll('ims-pano[active]')].map((/** @type {any} */ pano) => pano.hotspotState.yaw);
  })).toEqual([0, 90, 270]);
});

test('ims-video hides the cover when showCover is off', async ({ page }) => {
  let coverUrl = `${FIXTURE_ORIGIN}/fixture/img/0/400`;
  let sources = [{ src: 'a.mp4' }];
  await openFixture(page, {
    widgets: ['video'],
    body: `<ims-video src-data="default.json"></ims-video>
      <ims-video src-data="off.json"></ims-video>`,
    data: {
      'default.json': { imsType: 'video', coverUrl, sources },
      'off.json': { imsType: 'video', coverUrl, showCover: false, sources },
    },
  });
  await expect.poll(() => page.evaluate(() => {
    return [...document.querySelectorAll('ims-video[active]')].map((el) => {
      return el.shadowRoot.querySelector('video').getAttribute('poster');
    });
  })).toEqual([coverUrl, '']);
});

test('ims-diff filters can be switched off, and plugins keep a canvas of their own', async ({ page }) => {
  await openFixture(page, {
    widgets: ['diff'],
    body: '<ims-diff src-data="data.json"></ims-diff>',
    data: {
      'data.json': {
        imsType: 'diff',
        filters: ['', 'grayscale(100%)'],
        srcList: imageList(2),
      },
    },
  });
  await page.waitForSelector('ims-diff canvas[layer]');
  let states = await page.evaluate(() => {
    /** @type {any} */
    let diff = document.querySelector('ims-diff');
    let getState = () => {
      /** @type {HTMLCanvasElement[]} */
      let layers = [...diff.shadowRoot.querySelectorAll('canvas[layer]')];
      return {
        filters: layers.filter((layer) => layer.checkVisibility()).map((layer) => layer.style.filter),
        pixel: [...diff.ctx2d.getImageData(10, 10, 1, 1).data].join(),
      };
    };
    let states = [getState()];
    diff.toggleFilters();
    states.push(getState());
    diff.toggleFilters();
    states.push(getState());
    return states;
  });
  let filtered = {
    filters: ['', 'grayscale(100%)'],
    pixel: TRANSPARENT,
  };
  expect(states).toEqual([
    filtered,
    {
      filters: [],
      pixel: RED,
    },
    filtered,
  ]);
});

/** One triangle */
function createModel() {
  let positions = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
  return {
    asset: { version: '2.0' },
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
    bufferViews: [{ buffer: 0, byteLength: positions.length }],
    buffers: [{
      byteLength: positions.length,
      uri: `data:application/octet-stream;base64,${positions.toString('base64')}`,
    }],
  };
}

test('ims-model shows the model even if the surroundings image fails', async ({ page }) => {
  /** @type {string[]} */
  let requests = [];
  page.on('request', (request) => {
    if (/surroundings|img/.test(request.url())) {
      requests.push(new URL(request.url()).pathname);
    }
  });
  await openFixture(page, {
    widgets: ['model'],
    body: `<script>
        window.imsErrors = [];
        document.addEventListener('ims-error', (e) => { window.imsErrors.push(e.detail.error.message); });
      </script>
      <ims-model src-data="plain.json" dispatch-events></ims-model>
      <ims-model src-data="reflective.json" dispatch-events></ims-model>
      <ims-model src-data="broken.json" dispatch-events></ims-model>`,
    data: {
      'model.gltf': createModel(),
      'plain.json': { imsType: 'model', srcList: ['model.gltf'] },
      'reflective.json': { imsType: 'model', envMapUrl: '/fixture/img/0/400x200', srcList: ['model.gltf'] },
      'broken.json': { imsType: 'model', envMapUrl: 'surroundings.jpg', srcList: ['model.gltf'] },
    },
  });
  await expect(page.locator('ims-model[active]')).toHaveCount(3);
  await expect.poll(() => page.evaluate(() => window['imsErrors'])).toEqual([
    'Environment image failed to load: surroundings.jpg',
  ]);
  expect(requests.sort()).toEqual(['/fixture/img/0/400x200', '/fixture/surroundings.jpg']);
});

test('ims-model stays silent when it is removed or gets new data while loading', async ({ page }) => {
  /** @type {string[]} */
  let errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  await openFixture(page, {
    widgets: ['model'],
    body: `<script>
        let originalFetch = window.fetch;
        window.fetch = async (url) => {
          let response = await originalFetch(url);
          if (String(url).includes('model.gltf')) {
            await new Promise((resolve) => setTimeout(resolve, 600));
          }
          return response;
        };
        document.addEventListener('ims-load', () => { window.loadCount = (window.loadCount || 0) + 1; });
      </script>
      <ims-model id="removed" src-data="data.json" dispatch-events></ims-model>
      <ims-model id="changed" src-data="data.json" dispatch-events></ims-model>`,
    data: {
      'model.gltf': createModel(),
      'data.json': { imsType: 'model', srcList: ['model.gltf'] },
      'next.json': { imsType: 'model', srcList: ['model.gltf'] },
    },
  });
  await page.waitForFunction(() => window['loadCount'] === 2);
  await page.evaluate(() => {
    document.getElementById('removed').remove();
    document.getElementById('changed').setAttribute('src-data', 'next.json');
  });
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
});
