export const CACHE_KEY_PREFIX = 'tongue:cache:page:';

export function isCacheValid(timestamp, ttlMs) {
  if (!timestamp || typeof timestamp !== 'number') return false;
  return Date.now() - timestamp < ttlMs;
}

export function buildCacheKey(page) {
  return `${CACHE_KEY_PREFIX}${page}`;
}
