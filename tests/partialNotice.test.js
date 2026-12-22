import { describe, it, expect } from 'vitest';
import { getPartialLoadMessage } from '@/js/utils/partialNotice.js';

describe('getPartialLoadMessage', () => {
  it('returns an empty message when nothing failed', () => {
    expect(getPartialLoadMessage(0)).toBe('');
  });

  it('uses the singular form for one missing story', () => {
    expect(getPartialLoadMessage(1)).toContain('1 notizia non è stata caricata');
  });

  it('uses the plural form for more missing stories', () => {
    expect(getPartialLoadMessage(3)).toContain('3 notizie non sono state caricate');
  });

  it('tells the user how to recover', () => {
    expect(getPartialLoadMessage(1)).toContain('Aggiorna news');
  });
});
