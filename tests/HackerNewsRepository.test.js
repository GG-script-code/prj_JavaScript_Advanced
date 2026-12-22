import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HackerNewsRepository } from '@/js/api/HackerNewsRepository.js';

const localStorageMock = (() => {
  let store = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    key: (index) => Object.keys(store)[index] ?? null,
    getItem: (key) => store[key] ?? null,
    setItem: (key, value) => {
      store[key] = String(value);
    },
    removeItem: (key) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

describe('HackerNewsRepository', () => {
  let mockClient;
  let repo;

  beforeEach(() => {
    mockClient = { get: vi.fn() };
    repo = new HackerNewsRepository(mockClient, false);
  });

  describe('getNewStoryIds', () => {
    it('returns the list of ids', async () => {
      mockClient.get.mockResolvedValueOnce({ data: [1, 2, 3] });
      const ids = await repo.getNewStoryIds();
      expect(ids).toEqual([1, 2, 3]);
    });

    it('returns empty array if response is not an array', async () => {
      mockClient.get.mockResolvedValueOnce({ data: null });
      const ids = await repo.getNewStoryIds();
      expect(ids).toEqual([]);
    });
  });

  it('sets a timeout on every request', async () => {
    mockClient.get.mockResolvedValueOnce({ data: [1] }).mockResolvedValueOnce({ data: null });
    await repo.getNewStoryIds();
    await repo.getStoryDetails(1);
    expect(mockClient.get.mock.calls).toEqual([
      [expect.stringContaining('/newstories.json'), { timeout: 10_000 }],
      [expect.stringContaining('/item/1.json'), { timeout: 10_000 }],
    ]);
  });

  describe('getStoryDetails', () => {
    it('normalizes a full story', async () => {
      mockClient.get.mockResolvedValueOnce({
        data: { id: 1, title: 'Test', url: 'https://test.com', time: 123 },
      });
      const story = await repo.getStoryDetails(1);
      expect(story).toEqual({
        id: 1,
        title: 'Test',
        url: 'https://test.com',
        time: 123,
      });
    });

    it('builds fallback url when url is missing', async () => {
      mockClient.get.mockResolvedValueOnce({
        data: { id: 42, title: 'No URL', time: 123 },
      });
      const story = await repo.getStoryDetails(42);
      expect(story.url).toBe('https://news.ycombinator.com/item?id=42');
    });

    it('does not build a fallback url when the id is missing', async () => {
      mockClient.get.mockResolvedValueOnce({ data: { title: 'No URL, no id', time: 123 } });
      const story = await repo.getStoryDetails(42);
      expect(story.url).toBeNull();
    });

    it.each([undefined, null, '', 42, {}])('replaces the invalid title %j', async (title) => {
      mockClient.get.mockResolvedValueOnce({ data: { id: 1, title, time: 123 } });
      const story = await repo.getStoryDetails(1);
      expect(story.title).toBe('Senza titolo');
    });

    it('returns null when server returns null', async () => {
      mockClient.get.mockResolvedValueOnce({ data: null });
      const story = await repo.getStoryDetails(999);
      expect(story).toBeNull();
    });

    it('returns null for an item marked as deleted', async () => {
      mockClient.get.mockResolvedValueOnce({ data: { id: 7, deleted: true, time: 123 } });
      const story = await repo.getStoryDetails(7);
      expect(story).toBeNull();
    });

    it.each([undefined, null, 'not-a-date', NaN, -1, 1e15])(
      'normalizes the missing or invalid time %j to null',
      async (time) => {
        mockClient.get.mockResolvedValueOnce({ data: { id: 1, title: 'No date', time } });
        const story = await repo.getStoryDetails(1);
        expect(story.time).toBeNull();
      }
    );
  });

  describe('getStoriesBatch', () => {
    it('returns empty array for empty input', async () => {
      const { stories } = await repo.getStoriesBatch([]);
      expect(stories).toEqual([]);
    });

    it('filters out null items and keeps the rest', async () => {
      mockClient.get
        .mockResolvedValueOnce({ data: { id: 1, title: 'A', url: 'https://a.com', time: 1 } })
        .mockResolvedValueOnce({ data: null })
        .mockResolvedValueOnce({ data: { id: 3, title: 'C', url: 'https://c.com', time: 3 } });

      const { stories } = await repo.getStoriesBatch([1, 2, 3]);
      expect(stories).toHaveLength(2);
      expect(stories.map((s) => s.id)).toEqual([1, 3]);
    });

    it('throws when all requests fail, keeping the original error as cause', async () => {
      const networkError = new Error('Network error');
      mockClient.get.mockRejectedValue(networkError);
      await expect(repo.getStoriesBatch([1, 2, 3])).rejects.toMatchObject({
        message: 'All story requests failed',
        cause: networkError,
      });
    });

    it('keeps the available stories when only some requests fail', async () => {
      mockClient.get
        .mockResolvedValueOnce({ data: { id: 1, title: 'A', time: 1 } })
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({ data: { id: 3, title: 'C', time: 3 } });

      const { stories, failedCount } = await repo.getStoriesBatch([1, 2, 3]);
      expect(stories.map((s) => s.id)).toEqual([1, 3]);
      expect(failedCount).toBe(1);
    });

    it('counts every failed request', async () => {
      mockClient.get
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({ data: { id: 2, title: 'B', time: 2 } })
        .mockRejectedValueOnce(new Error('Network error'));

      const { stories, failedCount } = await repo.getStoriesBatch([1, 2, 3]);
      expect(stories).toHaveLength(1);
      expect(failedCount).toBe(2);
    });

    it('does not count deleted or null items as failures', async () => {
      mockClient.get
        .mockResolvedValueOnce({ data: { id: 1, title: 'A', time: 1 } })
        .mockResolvedValueOnce({ data: { id: 2, deleted: true } })
        .mockResolvedValueOnce({ data: null });

      const { stories, failedCount } = await repo.getStoriesBatch([1, 2, 3]);
      expect(stories).toHaveLength(1);
      expect(failedCount).toBe(0);
    });

    it('returns empty array without throwing when all items are missing or deleted', async () => {
      mockClient.get
        .mockResolvedValueOnce({ data: null })
        .mockResolvedValueOnce({ data: { id: 2, deleted: true } });

      expect(await repo.getStoriesBatch([1, 2])).toEqual({ stories: [], failedCount: 0 });
    });
  });

  describe('getStoriesBatch with cache', () => {
    beforeEach(() => {
      localStorageMock.clear();
    });

    it('caches stories after fetching and reuses them on second call', async () => {
      const cachedRepo = new HackerNewsRepository(mockClient, true);
      const story = { id: 1, title: 'Cached', url: 'https://c.com', time: 100 };
      mockClient.get.mockResolvedValue({ data: story });

      const { stories: first } = await cachedRepo.getStoriesBatch([1]);
      expect(first).toHaveLength(1);
      expect(mockClient.get).toHaveBeenCalledTimes(1);

      const { stories: second } = await cachedRepo.getStoriesBatch([1]);
      expect(second).toHaveLength(1);
      expect(mockClient.get).toHaveBeenCalledTimes(1);
    });

    it('does not cache a partial batch, so the missing story can be recovered', async () => {
      const cachedRepo = new HackerNewsRepository(mockClient, true);
      const storyA = { id: 1, title: 'A', time: 1 };
      const storyB = { id: 2, title: 'B', time: 2 };
      mockClient.get
        .mockResolvedValueOnce({ data: storyA })
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({ data: storyA })
        .mockResolvedValueOnce({ data: storyB });

      expect((await cachedRepo.getStoriesBatch([1, 2])).stories).toHaveLength(1);
      expect((await cachedRepo.getStoriesBatch([1, 2])).stories).toHaveLength(2);
    });

    it('caches a complete batch even if it contains deleted items', async () => {
      const cachedRepo = new HackerNewsRepository(mockClient, true);
      mockClient.get
        .mockResolvedValueOnce({ data: { id: 1, title: 'A', time: 1 } })
        .mockResolvedValueOnce({ data: { id: 2, deleted: true } });

      await cachedRepo.getStoriesBatch([1, 2]);
      expect((await cachedRepo.getStoriesBatch([1, 2])).stories).toHaveLength(1);
      expect(mockClient.get).toHaveBeenCalledTimes(2);
    });

    it('ignores expired cache entries', async () => {
      const cachedRepo = new HackerNewsRepository(mockClient, true);
      const story = { id: 2, title: 'Expired', url: 'https://e.com', time: 200 };
      mockClient.get.mockResolvedValue({ data: story });

      const cacheKey = 'tongue:cache:page:2';
      localStorageMock.setItem(
        cacheKey,
        JSON.stringify({
          stories: [story],
          timestamp: Date.now() - 20 * 60 * 1000,
        })
      );

      await cachedRepo.getStoriesBatch([2]);
      expect(mockClient.get).toHaveBeenCalledTimes(1);
    });

    it('removes only its own expired or unreadable entries when it saves a new one', async () => {
      const entry = (age) => JSON.stringify({ stories: [], timestamp: Date.now() - age });
      localStorageMock.setItem('tongue:cache:page:10', entry(20 * 60 * 1000));
      localStorageMock.setItem('tongue:cache:page:11', 'not json');
      localStorageMock.setItem('tongue:cache:page:12', entry(1000));
      localStorageMock.setItem('tongue:theme', 'dark');
      localStorageMock.setItem('other-app', 'value');
      mockClient.get.mockResolvedValue({ data: { id: 1, title: 'New', time: 1 } });

      await new HackerNewsRepository(mockClient, true).getStoriesBatch([1]);

      const keys = Array.from({ length: localStorageMock.length }, (_, i) =>
        localStorageMock.key(i)
      );
      expect(keys.sort()).toEqual([
        'other-app',
        'tongue:cache:page:1',
        'tongue:cache:page:12',
        'tongue:theme',
      ]);
    });

    it('ignores a cache entry without a list of stories', async () => {
      localStorageMock.setItem('tongue:cache:page:1', JSON.stringify({ timestamp: Date.now() }));
      mockClient.get.mockResolvedValue({ data: { id: 1, title: 'New', time: 1 } });

      const { stories } = await new HackerNewsRepository(mockClient, true).getStoriesBatch([1]);
      expect(stories.map((story) => story.id)).toEqual([1]);
    });

    it('does not cache when cache is disabled', async () => {
      const noCacheRepo = new HackerNewsRepository(mockClient, false);
      const story = { id: 3, title: 'NoCache', url: 'https://n.com', time: 300 };
      mockClient.get.mockResolvedValue({ data: story });

      await noCacheRepo.getStoriesBatch([3]);
      await noCacheRepo.getStoriesBatch([3]);
      expect(mockClient.get).toHaveBeenCalledTimes(2);
    });
  });
});
