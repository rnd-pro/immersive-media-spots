/**
 * @param {number} seconds
 * @returns {string} `mm:ss`, or `h:mm:ss` starting from one hour
 */
export function formatTime(seconds) {
  let total = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
  let hours = Math.floor(total / 3600);
  let tail = [
    Math.floor(total / 60) % 60,
    total % 60,
  ].map((n) => String(n).padStart(2, '0')).join(':');
  return hours ? `${hours}:${tail}` : tail;
}
