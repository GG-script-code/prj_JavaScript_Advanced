export const SORT_CRITERIA = {
  NEWEST_FIRST: 'newest',
  TITLE_ASC: 'title-asc',
  TITLE_DESC: 'title-desc',
};

export function sortStories(stories, criterion) {
  if (!Array.isArray(stories)) return [];
  const copy = [...stories];

  switch (criterion) {
    case SORT_CRITERIA.TITLE_ASC:
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    case SORT_CRITERIA.TITLE_DESC:
      return copy.sort((a, b) => b.title.localeCompare(a.title));
    case SORT_CRITERIA.NEWEST_FIRST:
    default:
      // Hacker News already lists the newest stories first: keep its order
      return copy;
  }
}
