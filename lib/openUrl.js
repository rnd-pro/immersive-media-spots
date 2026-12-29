/**
 * Opens a link of a config in a new tab. A `javascript:` link would run code in the page.
 *
 * @param {string} url
 */
export function openUrl(url) {
  let link = document.createElement('a');
  link.href = url;
  if (link.protocol === 'javascript:') {
    console.warn(`[IMS] Script link is not opened: ${url}`);
    return;
  }
  window.open(url, '_blank');
}
