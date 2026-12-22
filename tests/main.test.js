import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { get, screen } = vi.hoisted(() => ({
  get: vi.fn(),
  screen: { ids: [], error: null },
}));

vi.mock('axios', () => ({ default: { get } }));

// Fake renderer: it records what the user would see
vi.mock('@/js/ui/NewsRenderer.js', () => ({
  NewsRenderer: class {
    clear() {
      screen.ids = [];
      screen.error = null;
    }
    renderStories(stories, groups) {
      const shown = groups ? groups.flatMap((group) => group.stories) : stories;
      screen.ids = shown.map((story) => story.id);
      screen.error = null;
    }
    showError(message) {
      screen.error = message;
    }
    clearError() {
      screen.error = null;
    }
    showLoading() {}
    hideLoading() {}
  },
}));
vi.mock('@/js/ui/ThemeManager.js', () => ({ ThemeManager: class {} }));
vi.mock('@/js/ui/BackToTop.js', () => ({ BackToTop: class {} }));

const page = { activeElement: null, body: { focus() {} } };

function createElement() {
  const listeners = {};
  let disabled = false;
  return {
    style: { display: 'none' },
    // Like in the browser, a focused element loses the focus when it is disabled
    get disabled() {
      return disabled;
    },
    set disabled(value) {
      disabled = value;
      if (disabled && page.activeElement === this) page.activeElement = page.body;
    },
    focus() {
      if (!disabled && this.style.display !== 'none') page.activeElement = this;
    },
    textContent: '',
    value: '',
    addEventListener(type, listener) {
      (listeners[type] ??= []).push(listener);
    },
    click() {
      if (!this.disabled) listeners.click?.forEach((listener) => listener());
    },
    type(value) {
      this.value = value;
      listeners.input?.forEach((listener) => listener({ target: this }));
    },
  };
}

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('main', () => {
  let elements;
  let api;
  let loadMore;
  let refresh;
  let notice;
  let status;

  const start = async () => {
    await import('@/js/main.js');
    await flush();
  };
  // Keeps every new request pending until the returned function is called
  const pauseApi = () => {
    let resume;
    api.gate = new Promise((resolve) => {
      resume = resolve;
    });
    return async () => {
      api.gate = null;
      resume();
      await flush();
    };
  };
  const countIdRequests = () => get.mock.calls.filter(([url]) => url.includes('newstories')).length;
  const expectReady = () => {
    expect(loadMore).toMatchObject({ disabled: false, style: { display: 'inline-block' } });
    expect(refresh.disabled).toBe(false);
  };

  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    Object.assign(screen, { ids: [], error: null });

    elements = {};
    const getElement = (selector) => (elements[selector] ??= createElement());
    const store = {};
    page.activeElement = page.body;
    vi.stubGlobal('document', Object.assign(page, { querySelector: getElement }));
    vi.stubGlobal('localStorage', {
      getItem: (key) => store[key] ?? null,
      setItem: (key, value) => {
        store[key] = value;
      },
    });
    loadMore = getElement('#load-more-btn');
    refresh = getElement('#refresh-btn');
    notice = getElement('#partial-notice');
    status = getElement('#load-status');
    refresh.style.display = 'inline-block';

    api = {
      ids: range(1, 25),
      idsFail: false,
      itemsFail: false,
      failedIds: [],
      missingIds: [],
      gate: null,
    };
    get.mockReset().mockImplementation(async (url) => {
      const { ids, idsFail, itemsFail, failedIds, missingIds, gate } = api;
      await gate;
      if (url.includes('newstories')) {
        if (idsFail) throw new Error('Network error');
        return { data: ids };
      }
      const id = Number(url.match(/item\/(\d+)/)[1]);
      if (itemsFail || failedIds.includes(id)) throw new Error('Network error');
      if (missingIds.includes(id)) return { data: null };
      return { data: { id, title: `Story ${id}`, time: 1700000000 - id } };
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('initial loading', () => {
    it('shows the first 10 stories and becomes ready', async () => {
      await start();
      expect(screen).toEqual({ ids: range(1, 10), error: null });
      expectReady();
    });

    it('recovers through refresh when the ids request fails, with a working Load More', async () => {
      api.idsFail = true;
      await start();
      expect(screen.error).toContain('Impossibile caricare le news');
      expect(refresh.disabled).toBe(false);

      api.idsFail = false;
      refresh.click();
      await flush();
      expect(screen).toEqual({ ids: range(1, 10), error: null });

      loadMore.click();
      await flush();
      expect(screen.ids).toEqual(range(1, 20));
      expectReady();
    });

    it('recovers through Load More when all the first stories fail', async () => {
      api.itemsFail = true;
      await start();
      expect(screen.error).toContain('Errore nel caricamento');
      expectReady();

      api.itemsFail = false;
      loadMore.click();
      await flush();
      expect(screen).toEqual({ ids: range(1, 10), error: null });
    });

    it('recovers through refresh when the list of ids is empty', async () => {
      api.ids = [];
      await start();
      expect(screen.error).toContain('Nessuna news');

      api.ids = range(1, 25);
      refresh.click();
      await flush();
      expect(screen.ids).toEqual(range(1, 10));
      expectReady();
    });

    it('shows a message when the first stories do not exist, and can load the next ones', async () => {
      api.missingIds = range(1, 10);
      await start();
      expect(screen.error).toContain('Nessuna news');
      expectReady();

      loadMore.click();
      await flush();
      expect(screen).toEqual({ ids: range(11, 20), error: null });
    });

    it('hides Load More when there is only one page', async () => {
      api.ids = range(1, 5);
      await start();
      expect(screen.ids).toEqual(range(1, 5));
      expect(loadMore.style.display).toBe('none');
    });

    it('does not start a second load if refresh is clicked meanwhile', async () => {
      const resume = pauseApi();
      await start();
      refresh.click();
      await resume();
      expect(countIdRequests()).toBe(1);
      expect(screen.ids).toEqual(range(1, 10));
    });
  });

  describe('Load More', () => {
    it('keeps the order of the Hacker News list across pages, whatever the dates are', async () => {
      // In this list the dates do not follow the order of the ids
      api.ids = [7, 21, 3, 15, 9, 1, 30, 12, 18, 5, 40, 2, 33, 11];
      await start();
      expect(screen.ids).toEqual(api.ids.slice(0, 10));

      loadMore.click();
      await flush();
      expect(screen.ids).toEqual(api.ids);
    });

    it('loads every page once and hides the button at the end', async () => {
      await start();
      loadMore.click();
      await flush();
      expect(screen.ids).toEqual(range(1, 20));
      loadMore.click();
      await flush();
      expect(screen.ids).toEqual(range(1, 25));
      expect(loadMore.style.display).toBe('none');
    });

    it('ignores repeated clicks while a request is pending', async () => {
      await start();
      get.mockClear();
      const resume = pauseApi();
      loadMore.click();
      loadMore.click();
      expect(loadMore.disabled).toBe(true);
      await resume();
      expect(get).toHaveBeenCalledTimes(10);
      expect(screen.ids).toEqual(range(1, 20));
      expectReady();
    });

    it('keeps the list after a failure and retries the same page', async () => {
      await start();
      api.itemsFail = true;
      loadMore.click();
      await flush();
      expect(screen.ids).toEqual(range(1, 10));
      expect(screen.error).toContain('Errore nel caricamento');
      expectReady();

      api.itemsFail = false;
      loadMore.click();
      await flush();
      expect(screen).toEqual({ ids: range(1, 20), error: null });
    });
  });

  describe('refresh', () => {
    it('starts again from the first page of the new list', async () => {
      await start();
      loadMore.click();
      await flush();
      api.ids = range(101, 125);
      refresh.click();
      await flush();
      expect(screen.ids).toEqual(range(101, 110));

      loadMore.click();
      await flush();
      expect(screen.ids).toEqual(range(101, 120));
    });

    it('loads only 10 stories when it is clicked repeatedly', async () => {
      await start();
      get.mockClear();
      const resume = pauseApi();
      refresh.click();
      refresh.click();
      refresh.click();
      expect(refresh.disabled).toBe(true);
      await resume();
      expect(countIdRequests()).toBe(1);
      expect(screen.ids).toEqual(range(1, 10));
      expectReady();
    });

    it('can be retried after a failure', async () => {
      await start();
      api.idsFail = true;
      refresh.click();
      await flush();
      expect(screen.ids).toEqual([]);
      expect(screen.error).toContain('Impossibile caricare le news');
      expect(refresh.disabled).toBe(false);

      api.idsFail = false;
      refresh.click();
      await flush();
      expect(screen).toEqual({ ids: range(1, 10), error: null });
      expectReady();
    });

    it('clears the partial failure notice and recovers the missing stories', async () => {
      api.failedIds = [2, 3];
      await start();
      expect(notice.textContent).toContain('2 notizie');

      api.failedIds = [];
      refresh.click();
      await flush();
      expect(notice.textContent).toBe('');
      expect(screen.ids).toEqual(range(1, 10));
    });
  });

  describe('screen reader and keyboard support', () => {
    it('announces the loading and the number of stories shown', async () => {
      const resume = pauseApi();
      await start();
      expect(status.textContent).toContain('Caricamento');
      await resume();
      expect(status.textContent).toBe('Notizie visualizzate: 10 su 10 caricate.');

      const search = elements['#search-input'];
      search.type('Story 7');
      expect(status.textContent).toBe('Notizie visualizzate: 1 su 10 caricate.');
    });

    it('clears the loading message after an error', async () => {
      api.idsFail = true;
      await start();
      expect(status.textContent).toBe('');
    });

    it.each([
      ['Load More', () => loadMore],
      ['refresh', () => refresh],
    ])('gives the focus back to %s after loading', async (_, getButton) => {
      await start();
      const resume = pauseApi();
      getButton().focus();
      getButton().click();
      expect(page.activeElement).toBe(page.body);
      await resume();
      expect(page.activeElement).toBe(getButton());
    });

    it('does not move the focus if the user went elsewhere while loading', async () => {
      await start();
      const resume = pauseApi();
      loadMore.focus();
      loadMore.click();
      elements['#search-input'].style.display = 'block';
      elements['#search-input'].focus();
      await resume();
      expect(page.activeElement).toBe(elements['#search-input']);
    });
  });

  describe('refresh and Load More together', () => {
    it('does not refresh while Load More is pending, then allows it', async () => {
      await start();
      const resume = pauseApi();
      loadMore.click();
      api.ids = range(101, 125);
      refresh.click();
      expect(refresh.disabled).toBe(true);
      await resume();
      expect(screen.ids).toEqual(range(1, 20));

      refresh.click();
      await flush();
      expect(screen.ids).toEqual(range(101, 110));
      expectReady();
    });

    it('does not load more while a refresh is pending', async () => {
      await start();
      api.ids = range(101, 125);
      const resume = pauseApi();
      refresh.click();
      loadMore.click();
      expect(loadMore.disabled).toBe(true);
      await resume();
      expect(screen.ids).toEqual(range(101, 110));
      expectReady();
    });
  });
});
