import { describe, it, expect } from 'vitest';
import { formatDate } from '@/js/utils/dateFormatter.js';

describe('formatDate', () => {
  // Built from local time, so the result does not depend on the time zone
  it('formats day, month, year and time in Italian', () => {
    const timestamp = new Date(2023, 10, 14, 9, 5).getTime() / 1000;
    expect(formatDate(timestamp)).toMatch(/^14 nov 2023\D+09:05$/);
  });

  it('returns fallback for null', () => {
    expect(formatDate(null)).toBe('Data sconosciuta');
  });

  it('returns fallback for undefined', () => {
    expect(formatDate(undefined)).toBe('Data sconosciuta');
  });

  it('returns fallback for zero', () => {
    expect(formatDate(0)).toBe('Data sconosciuta');
  });
});
