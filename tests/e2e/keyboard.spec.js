import { test, expect } from '@playwright/test';
import { imageList, openFixture } from './fixtures.js';

/**
 * Icon, spot id or tag name of the focused element.
 *
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<string>}
 */
function getFocused(page) {
  return page.evaluate(() => {
    let el = /** @type {HTMLElement} */ (document.activeElement);
    while (el.shadowRoot?.activeElement) {
      el = /** @type {HTMLElement} */ (el.shadowRoot.activeElement);
    }
    return el.getAttribute('icon') || el.dataset.id || el.localName;
  });
}

/**
 * Everything the Tab key visits between the two page inputs with the ids `before` and `after`.
 *
 * @param {import('@playwright/test').Page} page
 */
async function getTabStops(page) {
  await page.locator('#before').focus();
  let stops = [];
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement.id === 'after')) {
      return stops;
    }
    stops.push(await getFocused(page));
  }
  throw new Error(`The Tab key does not leave the widget: ${stops}`);
}

/** @param {string} widget */
function betweenInputs(widget) {
  return `<input id="before">${widget}<input id="after">`;
}

test.describe('toolbar buttons', () => {

  test.beforeEach(async ({ page }) => {
    await openFixture(page, {
      widgets: ['gallery'],
      body: betweenInputs('<ims-gallery src-data="data.json"></ims-gallery>') + '<div style="height: 3000px"></div>',
      data: {
        'data.json': { imsType: 'gallery', loop: false, srcList: imageList(3) },
      },
    });
    await page.waitForSelector('ims-gallery[active]');
  });

  /** @param {import('@playwright/test').Page} page */
  function getCurrent(page) {
    return page.evaluate(() => /** @type {any} */ (document.querySelector('ims-gallery')).$.current);
  }

  test('Tab visits enabled buttons only', async ({ page }) => {
    let stops = await getTabStops(page);
    expect(stops[0]).toBe('right');
    expect(stops).not.toContain('left');
    await page.locator('ims-button[icon="right"]').click();
    stops = await getTabStops(page);
    expect(stops.slice(0, 2)).toEqual(['left', 'right']);
  });

  test('Enter and Space press the focused button once and do not scroll the page', async ({ page }) => {
    await page.locator('ims-button[icon="right"]').focus();
    await page.keyboard.press('Enter');
    expect(await getCurrent(page)).toBe(1);
    await page.keyboard.press('Space');
    expect(await getCurrent(page)).toBe(2);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('a button that gets disabled under focus is not pressed, and Tab goes on from it', async ({ page }) => {
    let next = page.locator('ims-button[icon="right"]');
    await next.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(next).toHaveAttribute('disabled', '');
    await next.evaluate((el) => {
      window['clicks'] = 0;
      el.addEventListener('click', () => window['clicks']++);
      for (let [type, key] of [['keydown', 'Enter'], ['keydown', ' '], ['keyup', ' ']]) {
        el.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }));
      }
    });
    expect(await page.evaluate(() => window['clicks'])).toBe(0);
    await page.keyboard.press('Shift+Tab');
    expect(await getFocused(page)).toBe('left');
  });

});

test('Space on a focused spinner button toggles the playback once', async ({ page }) => {
  await openFixture(page, {
    widgets: ['spinner'],
    body: '<ims-spinner src-data="data.json"></ims-spinner>',
    data: {
      'data.json': { imsType: 'spinner', speed: 50, srcList: imageList(3) },
    },
  });
  await page.waitForSelector('ims-spinner[active]');
  let playing = page.locator('ims-spinner-toolbar ims-button[icon="manual"]');
  await page.locator('ims-spinner-toolbar ims-button[icon="play"]').focus();
  await page.keyboard.press('Space');
  await expect(playing).toHaveCount(1);
  await page.keyboard.press('Space');
  await expect(playing).toHaveCount(0);
});

test('Space on a focused button does not reach the page-wide handler of older spinners', async ({ page }) => {
  // A new ims-viewer can load a pinned spinner up to 1.3.13, which has this handler
  await openFixture(page, {
    widgets: ['spinner'],
    body: `<ims-spinner src-data="data.json"></ims-spinner>
      <script>
        window.onkeyup = (e) => {
          if (e.keyCode === 32) {
            document.querySelector('ims-spinner').togglePlay();
          }
        };
      </script>`,
    data: {
      'data.json': { imsType: 'spinner', speed: 50, srcList: imageList(3) },
    },
  });
  await page.waitForSelector('ims-spinner[active]');
  await page.locator('ims-spinner-toolbar ims-button[icon="play"]').click();
  await page.keyboard.press('Space');
  await expect(page.locator('ims-spinner-toolbar ims-button[icon="play"]')).toHaveCount(1);
});

test('the volume slider is skipped while the video is muted', async ({ page }) => {
  await openFixture(page, {
    widgets: ['video'],
    body: betweenInputs('<ims-video src-data="data.json"></ims-video>'),
    data: {
      'data.json': { imsType: 'video', sources: [{ src: 'a.mp4' }] },
    },
  });
  await page.waitForSelector('ims-video[active]');
  let slider = page.locator('ims-video ims-range');
  expect(await getTabStops(page)).toContain('input');
  await page.locator('ims-video ims-button[icon="unmute"]').press('Enter');
  await expect(slider).toHaveAttribute('disabled', '');
  expect(await getTabStops(page)).not.toContain('input');
  await page.locator('ims-video ims-button[icon="mute"]').press('Enter');
  await expect(slider).not.toHaveAttribute('disabled');
  expect(await getTabStops(page)).toContain('input');
});

test('hotspots are pressed from the keyboard, and hidden ones are skipped', async ({ page }) => {
  await openFixture(page, {
    widgets: [
      'gallery',
      'hotspots',
    ],
    body: betweenInputs(`<ims-gallery src-data="data.json">
        <ims-hotspots src-data="spots.json"></ims-hotspots>
      </ims-gallery>`),
    data: {
      'data.json': { imsType: 'gallery', srcList: imageList(2) },
      'spots.json': {
        imsType: 'hotspots',
        spots: [
          { id: 'first', label: 'First', x: 0.3, y: 0.3 },
          { id: 'second', label: 'Second', x: 0.7, y: 0.3, visible: { image: 1 } },
        ],
      },
    },
  });
  let spot = (id) => page.locator(`ims-hotspots .spot[data-id="${id}"]`);
  await expect(spot('first')).toBeVisible();
  let stops = await getTabStops(page);
  expect(stops).toContain('first');
  expect(stops).not.toContain('second');

  await page.evaluate(() => {
    window['pressed'] = [];
    document.addEventListener('ims-hotspot-click', (e) => {
      window['pressed'].push(/** @type {CustomEvent} */ (e).detail.id);
    });
    /** @type {any} */ (document.querySelector('ims-gallery')).$.onNext();
  });
  await expect(spot('second')).toBeVisible();
  expect(await getTabStops(page)).toContain('second');
  await spot('second').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => window['pressed'])).toEqual([
    'second',
    'second',
  ]);
});

test('the viewer bar is skipped until there is a way back', async ({ page }) => {
  await openFixture(page, {
    widgets: ['viewer'],
    body: betweenInputs('<ims-viewer src-data="gallery.json" url-template="/wgt/{{imsType}}/index.js"></ims-viewer>'),
    data: {
      'gallery.json': { imsType: 'gallery', srcList: imageList(2) },
      'diff.json': { imsType: 'diff', srcList: imageList(2) },
    },
  });
  await page.waitForSelector('ims-gallery[active]');
  await expect(page.locator('ims-viewer-toolbar')).toBeHidden();
  expect(await getTabStops(page)).not.toContain('home');
  await page.evaluate(() => {
    /** @type {any} */ (document.querySelector('ims-viewer')).$.onHotspotNavigate({ targetSrcData: 'diff.json' });
  });
  await page.waitForSelector('ims-diff[active]');
  await expect(page.locator('ims-viewer-toolbar')).toBeVisible();
  let stops = await getTabStops(page);
  expect(stops).toContain('home');
  expect(stops).toContain('arrow_left');
});

for (let key of ['Enter', 'Space']) {
  test(`${key} on a map marker opens the popup, and another ${key} presses its button`, async ({ page }) => {
    await openFixture(page, {
      widgets: ['map'],
      body: '<ims-map src-data="data.json"></ims-map>',
      data: {
        'data.json': {
          imsType: 'map',
          zoom: 3,
          tileUrl: '/fixture/img/0/256',
          markers: [
            {
              lat: 0,
              lng: 0,
              label: 'Label',
              api: {
                setZoom: 5,
              },
            },
          ],
        },
      },
    });
    await page.waitForSelector('ims-map[active]');
    await page.evaluate(() => {
      window['levels'] = [];
      /** @type {any} */ (document.querySelector('ims-map')).setZoom = (level) => window['levels'].push(level);
    });
    let button = page.locator('ims-map .leaflet-popup ims-button');
    await page.locator('ims-map .leaflet-marker-icon').focus();
    await page.keyboard.press(key);
    await expect(button).toBeFocused();
    expect(await page.evaluate(() => window['levels'])).toEqual([]);
    await page.keyboard.press(key);
    await expect(button).toHaveCount(0);
    expect(await page.evaluate(() => window['levels'])).toEqual([5]);
  });
}
