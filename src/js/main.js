import { HackerNewsRepository } from '@/js/api/HackerNewsRepository.js';
import { NewsRenderer } from '@/js/ui/NewsRenderer.js';
import { LoadMoreButton } from '@/js/ui/LoadMoreButton.js';
import { ThemeManager } from '@/js/ui/ThemeManager.js';
import { SearchBar } from '@/js/ui/SearchBar.js';
import { BackToTop } from '@/js/ui/BackToTop.js';
import { NewsControls } from '@/js/ui/NewsControls.js';
import { getNextBatch } from '@/js/utils/pagination.js';
import { filterStories } from '@/js/utils/search.js';
import { sortStories, SORT_CRITERIA } from '@/js/utils/sortStories.js';
import { groupStoriesByDate } from '@/js/utils/groupByDate.js';
import { getPartialLoadMessage } from '@/js/utils/partialNotice.js';
import { config } from '@/js/config.js';

const state = {
  allIds: [],
  page: 0,
  isLoading: false,
  loadedStories: [],
  failedCount: 0,
  filters: {
    query: '',
    sortCriterion: SORT_CRITERIA.NEWEST_FIRST,
  },
};

const repository = new HackerNewsRepository();
const renderer = new NewsRenderer('#news-container');
const loadMoreButton = new LoadMoreButton('#load-more-btn');
const refreshButton = document.querySelector('#refresh-btn');
const partialNotice = document.querySelector('#partial-notice');

new ThemeManager('#theme-toggle');
new BackToTop('#back-to-top');

function applyFiltersAndRender() {
  if (state.loadedStories.length === 0) return;

  let result = state.loadedStories;

  if (String(state.filters.query).trim() !== '') {
    result = filterStories(result, state.filters.query);
  }

  const isDateSort =
    state.filters.sortCriterion === SORT_CRITERIA.NEWEST_FIRST ||
    state.filters.sortCriterion === SORT_CRITERIA.OLDEST_FIRST;

  if (isDateSort) {
    const sorted = sortStories(result, state.filters.sortCriterion);
    const groups = groupStoriesByDate(sorted);
    if (state.filters.sortCriterion === SORT_CRITERIA.OLDEST_FIRST) {
      groups.reverse();
    }
    renderer.renderStories(sorted, groups);
  } else {
    const sorted = sortStories(result, state.filters.sortCriterion);
    renderer.renderStories(sorted, null);
  }
}

new SearchBar('#search-input', (query) => {
  state.filters.query = query;
  applyFiltersAndRender();
});

new NewsControls({
  sortSelector: '#sort-select',
  onChange: ({ sortCriterion }) => {
    state.filters.sortCriterion = sortCriterion;
    applyFiltersAndRender();
  },
});

function updatePartialNotice() {
  partialNotice.textContent = getPartialLoadMessage(state.failedCount);
}

// Only one load runs at a time: both buttons stay disabled until it ends
function setLoading(isLoading) {
  state.isLoading = isLoading;
  refreshButton.disabled = isLoading;

  if (isLoading) {
    loadMoreButton.disable();
    return;
  }

  loadMoreButton.enable();
  if (getNextBatch(state.allIds, state.page, config.pageSize).length > 0) {
    loadMoreButton.show();
  } else {
    loadMoreButton.hide();
  }
}

async function loadNextPage() {
  renderer.clearError();
  renderer.showLoading();

  try {
    const idsForPage = getNextBatch(state.allIds, state.page, config.pageSize);
    const { stories, failedCount } = await repository.getStoriesBatch(idsForPage);
    renderer.hideLoading();

    state.loadedStories = [...state.loadedStories, ...stories];
    state.failedCount += failedCount;
    state.page += 1;

    updatePartialNotice();
    applyFiltersAndRender();
  } catch (error) {
    renderer.hideLoading();
    renderer.showError('Errore nel caricamento delle news. Riprova piu tardi.');
    console.error('Load error:', error);
  }
}

async function loadMore() {
  if (state.isLoading) return;

  setLoading(true);
  await loadNextPage();
  setLoading(false);
}

async function loadFirstPage() {
  setLoading(true);
  renderer.showLoading();

  try {
    state.allIds = await repository.getNewStoryIds();
    renderer.hideLoading();

    if (state.allIds.length === 0) {
      renderer.showError('Nessuna news disponibile al momento.');
      return;
    }

    await loadNextPage();
  } catch (error) {
    renderer.hideLoading();
    renderer.showError('Impossibile caricare le news. Controlla la connessione.');
    console.error('Init error:', error);
  } finally {
    setLoading(false);
  }
}

async function refreshNews() {
  if (state.isLoading) return;

  state.allIds = [];
  state.page = 0;
  state.loadedStories = [];
  state.failedCount = 0;
  updatePartialNotice();
  state.filters.query = '';

  const searchInput = document.querySelector('#search-input');
  if (searchInput) searchInput.value = '';

  renderer.clear();
  loadMoreButton.hide();

  await loadFirstPage();
}

loadMoreButton.bindClick(loadMore);
refreshButton.addEventListener('click', refreshNews);

loadFirstPage();
