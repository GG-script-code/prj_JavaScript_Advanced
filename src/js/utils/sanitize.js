const HTML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const ALLOWED_PROTOCOLS = ['http:', 'https:'];

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]);
}

// Returns the normalized URL, or null if it is missing, invalid or not HTTP(S)
export function getSafeUrl(value) {
  try {
    const url = new URL(value);
    return ALLOWED_PROTOCOLS.includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

// Returns the Hacker News discussion URL, or null if the id is not a positive integer
export function getDiscussionUrl(id) {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return `https://news.ycombinator.com/item?id=${id}`;
}
