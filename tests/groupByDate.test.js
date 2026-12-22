import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { groupStoriesByDate } from '@/js/utils/groupByDate.js';

const toUnix = (...date) => new Date(...date).getTime() / 1000;

describe('groupStoriesByDate', () => {
  // Just after midnight: the results must not depend on when the tests run
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 2, 10, 0, 1) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('groups stories by day', () => {
    const stories = [
      { id: 1, title: 'A', time: toUnix(2026, 2, 10, 0, 1) },
      { id: 2, title: 'B', time: toUnix(2026, 2, 10, 0, 0) },
      { id: 3, title: 'C', time: toUnix(2026, 2, 9, 23, 59) },
    ];
    const groups = groupStoriesByDate(stories);
    expect(groups).toHaveLength(2);
    expect(groups[0].label).toBe('Oggi');
    expect(groups[0].stories).toHaveLength(2);
    expect(groups[1].label).toBe('Ieri');
    expect(groups[1].stories).toHaveLength(1);
  });

  it('returns empty for invalid input', () => {
    expect(groupStoriesByDate(null)).toEqual([]);
  });

  it('puts stories without a date in a separate group', () => {
    const stories = [
      { id: 1, title: 'Dated', time: toUnix(2026, 2, 10) },
      { id: 2, title: 'Null date', time: null },
      { id: 3, title: 'Missing date' },
    ];
    const groups = groupStoriesByDate(stories);
    expect(groups.map((group) => group.label)).toEqual(['Oggi', 'Data sconosciuta']);
    expect(groups[1].stories.map((story) => story.id)).toEqual([2, 3]);
  });

  it('never changes the order of the stories', () => {
    const stories = [
      { id: 4, time: toUnix(2026, 2, 9, 10) },
      { id: 3, time: toUnix(2026, 2, 10) },
      { id: 2, time: null },
      { id: 1, time: toUnix(2026, 2, 9, 12) },
    ];
    const groups = groupStoriesByDate(stories);
    expect(groups.flatMap((group) => group.stories)).toEqual(stories);
  });

  it('formats older dates with full date label', () => {
    const groups = groupStoriesByDate([{ id: 1, title: 'Old', time: toUnix(2026, 2, 7, 12) }]);
    expect(groups.map((group) => group.label)).toEqual(['sabato 7 marzo 2026']);
  });
});
