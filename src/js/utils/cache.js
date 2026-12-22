export const CACHE_KEY_PREFIX = 'tongue:cache:page:';

export function isCacheValid(timestamp, ttlMs) {
  if (!timestamp || typeof timestamp !== 'number') return false;
  const age = Date.now() - timestamp;
  // A negative age means the computer clock was moved back
  return age >= 0 && age < ttlMs;
}

export function buildCacheKey(page) {
  return `${CACHE_KEY_PREFIX}${page}`;
}
