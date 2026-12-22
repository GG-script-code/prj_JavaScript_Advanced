import axios from 'axios';
import { config } from '@/js/config.js';
import { safeGet, safeKeys, safeRemove, safeSet } from '@/js/storage.js';
import { buildCacheKey, CACHE_KEY_PREFIX, isCacheValid } from '@/js/utils/cache.js';
import { getDiscussionUrl } from '@/js/utils/sanitize.js';

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_UNIX_TIME = 8.64e12; // Latest date JavaScript can represent, in seconds

function normalizeTime(time) {
  return Number.isFinite(time) && time > 0 && time <= MAX_UNIX_TIME ? time : null;
}

export class HackerNewsRepository {
  constructor(client = axios, cacheEnabled = true) {
    this.client = client;
    this.cacheEnabled = cacheEnabled;
  }

  // Without a timeout a request that never answers would block the page forever
  fetchJson(path) {
    return this.client.get(`${config.apiBaseUrl}/${path}`, { timeout: config.requestTimeoutMs });
  }

  async getNewStoryIds() {
    const { data } = await this.fetchJson('newstories.json');
    return Array.isArray(data) ? data : [];
  }

  async getStoryDetails(id) {
    const { data } = await this.fetchJson(`item/${id}.json`);
    if (!data || data.deleted) return null;
    return {
      id: data.id,
      title: typeof data.title === 'string' && data.title ? data.title : 'Senza titolo',
      url: data.url || getDiscussionUrl(data.id),
      time: normalizeTime(data.time),
    };
  }

  // failedCount tells a partially failed batch from one that is short for other reasons
  async getStoriesBatch(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return { stories: [], failedCount: 0 };

    if (this.cacheEnabled) {
      const cacheKey = buildCacheKey(ids.join(','));
      const cached = safeGet(cacheKey);
      if (isCacheValid(cached?.timestamp, CACHE_TTL_MS) && Array.isArray(cached.stories)) {
        return { stories: cached.stories, failedCount: 0 };
      }
    }

    const results = await Promise.allSettled(ids.map((id) => this.getStoryDetails(id)));
    const failures = results.filter((r) => r.status === 'rejected');

    if (failures.length === results.length) {
      throw new Error('All story requests failed', { cause: failures[0].reason });
    }

    const stories = results
      .filter((r) => r.status === 'fulfilled' && r.value !== null)
      .map((r) => r.value);

    // A partial batch is not cached, so the missing stories can be fetched next time
    if (this.cacheEnabled && failures.length === 0 && stories.length > 0) {
      const cacheKey = buildCacheKey(ids.join(','));
      this.removeExpiredCache();
      safeSet(cacheKey, { stories, timestamp: Date.now() });
    }

    return { stories, failedCount: failures.length };
  }

  // Touches only this app's cached pages, not the saved theme or other keys
  removeExpiredCache() {
    safeKeys()
      .filter((key) => key.startsWith(CACHE_KEY_PREFIX))
      .filter((key) => !isCacheValid(safeGet(key)?.timestamp, CACHE_TTL_MS))
      .forEach((key) => safeRemove(key));
  }
}
