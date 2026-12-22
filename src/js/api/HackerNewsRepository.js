import axios from 'axios';
import { config } from '@/js/config.js';
import { safeGet, safeSet } from '@/js/storage.js';
import { buildCacheKey, isCacheValid } from '@/js/utils/cache.js';
import { getDiscussionUrl } from '@/js/utils/sanitize.js';

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export class HackerNewsRepository {
  constructor(client = axios, cacheEnabled = true) {
    this.client = client;
    this.cacheEnabled = cacheEnabled;
  }

  async getNewStoryIds() {
    const { data } = await this.client.get(`${config.apiBaseUrl}/newstories.json`);
    return Array.isArray(data) ? data : [];
  }

  async getStoryDetails(id) {
    const { data } = await this.client.get(`${config.apiBaseUrl}/item/${id}.json`);
    if (!data || data.deleted) return null;
    return {
      id: data.id,
      title: data.title || 'Senza titolo',
      url: data.url || getDiscussionUrl(data.id),
      time: Number.isFinite(data.time) ? data.time : null,
    };
  }

  // failedCount tells a partially failed batch from one that is short for other reasons
  async getStoriesBatch(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return { stories: [], failedCount: 0 };

    if (this.cacheEnabled) {
      const cacheKey = buildCacheKey(ids.join(','));
      const cached = safeGet(cacheKey);
      if (cached && isCacheValid(cached.timestamp, CACHE_TTL_MS)) {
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
      safeSet(cacheKey, { stories, timestamp: Date.now() });
    }

    return { stories, failedCount: failures.length };
  }
}
