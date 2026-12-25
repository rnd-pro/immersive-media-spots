import { test, expect } from '@playwright/test';
import { FIXTURE_ORIGIN, openFixture } from './fixtures.js';

const TILE_URL = '/fixture/img/0/256';
const INJECTION = '<img src="x" onerror="window.hacked = true">';

/** @param {import('@playwright/test').Page} page */
function isHacked(page) {
  return page.evaluate(() => !!window['hacked']);
}

test.describe('ims-map', () => {

  /**
   * @param {import('@playwright/test').Page} page
   * @param {Object<string, any>} config
   */
  async function openMap(page, config) {
    await openFixture(page, {
      widgets: ['map'],
      body: '<ims-map src-data="data.json"></ims-map>',
      data: {
        'data.json': { imsType: 'map', zoom: 3, tileUrl: TILE_URL, ...config },
      },
    });
    await page.waitForSelector('ims-map[active]');
  }

  /**
   * Opened by an event: a popup on the screen may cover the next marker
   *
   * @param {import('@playwright/test').Page} page
   * @param {number} markerIdx
   */
  async function openPopup(page, markerIdx) {
    await page.locator('ims-map .leaflet-marker-icon').nth(markerIdx).dispatchEvent('click');
  }

  test('marker labels and colors are not parsed as HTML', async ({ page }) => {
    await openMap(page, {
      markers: [
        { lat: 0, lng: 0, label: INJECTION, color: `red"/></svg>${INJECTION}` },
        { lat: 0, lng: 40, label: INJECTION, color: 'rgb(0, 128, 0)', api: { setZoom: 4 } },
      ],
    });
    let popup = page.locator('ims-map .leaflet-popup-content').last();
    await openPopup(page, 0);
    await expect(popup).toHaveText(INJECTION);
    await openPopup(page, 1);
    await expect(popup).toHaveText(INJECTION);
    await expect(popup.locator('ims-button')).toHaveAttribute('aria-label', INJECTION);
    await expect(page.locator('ims-map img[onerror]')).toHaveCount(0);
    expect(await isHacked(page)).toBe(false);
    let pinColor = await page.locator('ims-map .leaflet-marker-icon').nth(1).locator('path').evaluate((path) => getComputedStyle(path).fill);
    expect(pinColor).toBe('rgb(0, 128, 0)');
  });

  test('a popup shows the label and the action only when the marker has them', async ({ page }) => {
    await openMap(page, {
      markers: [
        { lat: 0, lng: -60, label: 'Label' },
        { lat: 0, lng: -20, api: { setZoom: 5 } },
        { lat: 0, lng: 20 },
      ],
    });
    let popup = page.locator('ims-map .leaflet-popup-content').last();
    await openPopup(page, 2);
    await expect(popup).toBeHidden();
    await openPopup(page, 0);
    await expect(popup).toHaveText('Label');
    await expect(popup.locator('ims-button')).toHaveCount(0);
    await openPopup(page, 1);
    await expect(popup).toHaveText('');
    let zoomRequest = page.evaluate(() => {
      return new Promise((resolve) => {
        /** @type {any} */ (document.querySelector('ims-map')).setZoom = resolve;
      });
    });
    await popup.locator('ims-button').click();
    expect(await zoomRequest).toBe(5);
    await expect(popup).toBeHidden();
  });

  test('the popup button works when another copy of the library has registered it first', async ({ page }) => {
    await openFixture(page, {
      widgets: ['map'],
      body: `<script>customElements.define('ims-button', class extends HTMLElement {});</script>
        <ims-map src-data="data.json"></ims-map>`,
      data: {
        'data.json': {
          imsType: 'map',
          tileUrl: TILE_URL,
          markers: [{ lat: 0, lng: 0, label: 'Label', api: { setZoom: 5 } }],
        },
      },
    });
    await page.waitForSelector('ims-map[active]');
    await openPopup(page, 0);
    await expect(page.locator('ims-map .leaflet-popup-content ims-button')).toHaveCount(1);
  });

  test('credits of a tile provider are shown as text and web links', async ({ page }) => {
    await openMap(page, {
      attribution: [
        { text: '© Provider & Co', url: 'https://example.com/copyright?a=1&b=2' },
        { text: INJECTION },
        { text: 'Script', url: 'javascript:window.hacked = true' },
      ],
    });
    let credit = page.locator('ims-map details');
    await expect(credit).not.toHaveAttribute('open');
    await credit.locator('summary').click();
    await expect(credit).toHaveText(`© Provider & Co | ${INJECTION} | Script`);
    await expect(credit.locator('a')).toHaveCount(1);
    await expect(credit.locator('a')).toHaveAttribute('href', 'https://example.com/copyright?a=1&b=2');
    expect(await isHacked(page)).toBe(false);
  });

  test('OpenStreetMap tiles keep their credit next to the custom ones', async ({ page }) => {
    await page.route('https://tile.openstreetmap.org/**', (route) => route.abort());
    await openMap(page, {
      tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: [{ text: 'City data' }],
    });
    await expect(page.locator('ims-map details')).toHaveText('© OpenStreetMap contributors | City data');
  });

  test('the credit button is hidden when there is nothing to show', async ({ page }) => {
    await openMap(page, {});
    await expect(page.locator('ims-map details')).toBeHidden();
  });

});

test('ims-video applies only the known attributes of sources and tracks', async ({ page }) => {
  await openFixture(page, {
    widgets: ['video'],
    body: '<ims-video src-data="data.json"></ims-video>',
    data: {
      'data.json': {
        imsType: 'video',
        sources: [
          { src: `${FIXTURE_ORIGIN}/fixture/a.mp4`, type: 'video/mp4', label: 'HQ', onerror: 'window.hacked = true' },
          { src: `x" onerror="window.hacked = true`, type: 'video/mp4' },
        ],
        tracks: [
          { src: 'en.vtt', kind: 'subtitles', srclang: 'en', label: 'English "UK"', default: true },
          { src: 'de.vtt', kind: 'subtitles', srclang: 'de', label: 'Deutsch', default: false },
        ],
      },
    },
  });
  await page.waitForSelector('ims-video[active]');
  let children = await page.evaluate(() => {
    let video = document.querySelector('ims-video').shadowRoot.querySelector('video');
    return [...video.children].map((el) => {
      return [el.localName, Object.fromEntries([...el.attributes].map(({ name, value }) => [name, value]))];
    });
  });
  expect(children).toEqual([
    ['source', { src: `${FIXTURE_ORIGIN}/fixture/a.mp4`, type: 'video/mp4' }],
    ['source', { src: 'x" onerror="window.hacked = true', type: 'video/mp4' }],
    ['track', { src: 'en.vtt', kind: 'subtitles', srclang: 'en', label: 'English "UK"', default: '' }],
    ['track', { src: 'de.vtt', kind: 'subtitles', srclang: 'de', label: 'Deutsch' }],
  ]);
  await page.waitForTimeout(300);
  expect(await isHacked(page)).toBe(false);
});
