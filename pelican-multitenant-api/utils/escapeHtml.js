/**
 * Escape user-controlled data for safe inclusion in HTML (prevents XSS in PDF/email).
 * @param {*} str - Value to escape (string, number, or falsy)
 * @returns {string} - Safe HTML string
 */
function escapeHtml(str) {
  if (str == null) return '';
  const s = String(str);
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

module.exports = { escapeHtml };
