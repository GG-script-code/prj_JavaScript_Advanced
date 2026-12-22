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
const loadStatus = document.querySelector('#load-status');
let focusedBeforeLoading = null;

new ThemeManager('#theme-toggle');
new BackToTop('#back-to-top');

function applyFiltersAndRender() {
  loadStatus.textContent = '';
  if (state.loadedStories.length === 0) return;

  const { query, sortCriterion } = state.filters;
  const stories = sortStories(filterStories(state.loadedStories, query), sortCriterion);
  const groups = sortCriterion === SORT_CRITERIA.NEWEST_FIRST ? groupStoriesByDate(stories) : null;
  renderer.renderStories(stories, groups);
  loadStatus.textContent = `Notizie visualizzate: ${stories.length} su ${state.loadedStories.length} caricate.`;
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

function showLoadError(message) {
  renderer.hideLoading();
  loadStatus.textContent = '';
  renderer.showError(message);
}

// Only one load runs at a time: both buttons stay disabled until it ends
function setLoading(isLoading) {
  state.isLoading = isLoading;
  if (isLoading) focusedBeforeLoading = document.activeElement;
  refreshButton.disabled = isLoading;

  if (isLoading) {
    loadStatus.textContent = 'Caricamento delle notizie in corso.';
    loadMoreButton.disable();
    return;
  }

  loadMoreButton.enable();
  if (getNextBatch(state.allIds, state.page, config.pageSize).length > 0) {
    loadMoreButton.show();
  } else {
    loadMoreButton.hide();
  }

  // A disabled button loses the focus: give it back to keyboard users
  if (document.activeElement === document.body) {
    focusedBeforeLoading?.focus({ preventScroll: true });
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
    if (state.loadedStories.length === 0) {
      showLoadError('Nessuna news disponibile al momento.');
    }
  } catch (error) {
    showLoadError('Errore nel caricamento delle news. Riprova più tardi.');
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

    if (state.allIds.length === 0) {
      showLoadError('Nessuna news disponibile al momento.');
      return;
    }

    renderer.hideLoading();
    await loadNextPage();
  } catch (error) {
    showLoadError('Impossibile caricare le news. Controlla la connessione.');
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
