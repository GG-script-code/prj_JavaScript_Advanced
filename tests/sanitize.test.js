import { describe, it, expect } from 'vitest';
import { escapeHtml, getDiscussionUrl, getSafeUrl } from '@/js/utils/sanitize.js';

describe('escapeHtml', () => {
  it('escapes HTML tags in a title', () => {
    expect(escapeHtml('The <Dialog> Element')).toBe('The &lt;Dialog&gt; Element');
  });

  it('escapes ampersands', () => {
    expect(escapeHtml('AT&T')).toBe('AT&amp;T');
  });

  it('escapes an already encoded entity so it is shown literally', () => {
    expect(escapeHtml('&lt;b&gt;')).toBe('&amp;lt;b&amp;gt;');
  });

  it('escapes double and single quotes', () => {
    expect(escapeHtml(`"Hello" & 'World'`)).toBe('&quot;Hello&quot; &amp; &#39;World&#39;');
  });

  it('keeps accents, symbols and emoji unchanged', () => {
    const title = 'Perché è così? 100% – C++ #1 🚀';
    expect(escapeHtml(title)).toBe(title);
  });

  it('returns an empty string for null or undefined', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('converts non-string values', () => {
    expect(escapeHtml(42)).toBe('42');
  });
});

describe('getSafeUrl', () => {
  it.each([
    'http://example.com/page',
    'https://example.com/page?a=1&b=2#top',
    'https://news.ycombinator.com/item?id=42',
  ])('accepts %s', (url) => {
    expect(getSafeUrl(url)).toBe(url);
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    '  javascript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///C:/secret.txt',
    'ftp://example.com/file',
  ])('rejects the disallowed protocol in %j', (url) => {
    expect(getSafeUrl(url)).toBeNull();
  });

  it.each([undefined, null, '', 'not a url', '/relative/path', 'http://', 42, {}])(
    'returns null for the missing or invalid URL %j',
    (url) => {
      expect(getSafeUrl(url)).toBeNull();
    }
  );
});

describe('getDiscussionUrl', () => {
  it('builds the Hacker News discussion URL for a valid id', () => {
    expect(getDiscussionUrl(42)).toBe('https://news.ycombinator.com/item?id=42');
  });

  it.each([undefined, null, 0, -1, 1.5, NaN, Infinity, '', '42', '1&x=2', '"><script>', {}, [42]])(
    'returns null for the missing or malformed id %j',
    (id) => {
      expect(getDiscussionUrl(id)).toBeNull();
    }
  );
});
