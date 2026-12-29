import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ImsMapData } from '../wgt/map/ImsMapData.js';
import { buildLeafletCss } from '../scripts/sync-leaflet-css.js';

describe('ImsMapData', () => {

  it('should have correct defaults', () => {
    let data = new ImsMapData();
    assert.equal(data.imsType, 'map');
    assert.deepEqual(data.center, [0, 0]);
    assert.equal(data.zoom, 13);
    assert.equal(data.minZoom, 1);
    assert.equal(data.maxZoom, 18);
    assert.deepEqual(data.markers, []);
  });

  it('should merge init values', () => {
    let data = new ImsMapData({
      center: [48.8, 2.3],
      zoom: 10,
    });
    assert.deepEqual(data.center, [48.8, 2.3]);
    assert.equal(data.zoom, 10);
  });

  it('should accept marker action fields', () => {
    let data = new ImsMapData({
      markers: [
        { lat: 10, lng: 20, label: 'A', url: 'https://example.com' },
        { lat: 30, lng: 40, label: 'B', targetSrcData: '../gallery/data.json' },
        { lat: 50, lng: 60, label: 'C', color: '#f00', api: { setZoom: 16 } },
      ],
    });
    assert.equal(data.markers.length, 3);
    assert.equal(data.markers[0].url, 'https://example.com');
    assert.equal(data.markers[1].targetSrcData, '../gallery/data.json');
    assert.equal(data.markers[2].color, '#f00');
    assert.deepEqual(data.markers[2].api, { setZoom: 16 });
  });

});

it('the map styles match the installed Leaflet version', async () => {
  let saved = await readFile(new URL('../wgt/map/leafletCss.js', import.meta.url), 'utf8');
  assert.equal(saved, await buildLeafletCss(), 'Run npm run sync-leaflet-css');
});
