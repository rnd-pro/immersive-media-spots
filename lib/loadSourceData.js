import { imageToData } from './imageToData.js';

/**
 * @param {String} srcDataUrl
 * @returns {Promise<any>}
 */
export async function loadSourceData(srcDataUrl) {
  let resp = await window.fetch(srcDataUrl);
  if (!resp.ok) {
    throw new Error(`Source data request failed with status ${resp.status}: ${srcDataUrl}`);
  }
  if (!resp.headers.get('Content-Type')?.toLowerCase().includes('image')) {
    return resp.json();
  }
  let url = URL.createObjectURL(await resp.blob());
  try {
    return await imageToData(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
