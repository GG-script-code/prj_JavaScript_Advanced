import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NewsRenderer } from '@/js/ui/NewsRenderer.js';

// Minimal container: it only collects the HTML that would be sent to the DOM
function createContainer() {
  return {
    innerHTML: '',
    insertAdjacentHTML(position, html) {
      this.innerHTML += html;
    },
  };
}

describe('NewsRenderer', () => {
  let container;
  let renderer;

  const render = (story) => {
    renderer.renderStories([{ id: 1, time: 1700000000, ...story }], null);
    return container.innerHTML;
  };

  beforeEach(() => {
    container = createContainer();
    vi.stubGlobal('document', { querySelector: () => container });
    renderer = new NewsRenderer('#news-container');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders a normal story with its title, link and date', () => {
    const html = render({ title: 'Normal title', url: 'https://example.com/a' });
    expect(html).toContain(
      '<a href="https://example.com/a" target="_blank" rel="noopener noreferrer">Normal title</a>'
    );
    expect(html).toContain('2023');
  });

  it('shows HTML-like titles and ampersands as text', () => {
    const html = render({ title: 'The <Dialog> Element at AT&T', url: 'https://example.com' });
    expect(html).toContain('The &lt;Dialog&gt; Element at AT&amp;T');
    expect(html).not.toContain('<Dialog>');
  });

  it.each([
    '<script>alert(1)</script>',
    '<img src=x onerror="alert(1)">',
    '</a><svg onload=alert(1)>',
  ])('does not output the malicious title %s as HTML', (title) => {
    const html = render({ title, url: 'https://example.com' });
    expect(html).not.toMatch(/<(script|img|svg)/i);
  });

  it('does not let a URL break out of the href attribute', () => {
    const html = render({ title: 'T', url: `https://example.com/#" onclick="alert(1)' x='` });
    expect(html).not.toContain('" onclick=');
    expect(html).toContain('target="_blank"');
  });

  it('links to the original URL even when the id is missing', () => {
    const html = render({ id: undefined, title: 'T', url: 'http://example.com/a' });
    expect(html).toContain('<a href="http://example.com/a"');
  });

  it.each([undefined, null, '', 'not a url', 'javascript:alert(1)', 'data:text/html,x'])(
    'links to the Hacker News discussion when the URL is %j and the id is valid',
    (url) => {
      const html = render({ id: 42, title: 'Still visible', url });
      expect(html).toContain(
        '<a href="https://news.ycombinator.com/item?id=42" target="_blank" rel="noopener noreferrer">Still visible</a>'
      );
    }
  );

  it.each([undefined, null, 0, -1, 1.5, '42', 'abc', '1" onclick="alert(1)'])(
    'renders only the title when the URL is invalid and the id is %j',
    (id) => {
      const html = render({ id, title: 'Still visible', url: 'javascript:alert(1)' });
      expect(html).toContain('Still visible');
      expect(html).not.toContain('<a ');
      expect(html).not.toContain('alert(1)');
    }
  );

  it.each([
    ['original URL', { id: 42, url: 'https://example.com' }],
    ['discussion URL (missing URL)', { id: 42, url: undefined }],
    ['discussion URL (invalid URL)', { id: 42, url: 'javascript:alert(1)' }],
    ['no link (missing id)', { id: undefined, url: 'not a url' }],
    ['no link (malformed id)', { id: '<b>1</b>', url: 'not a url' }],
  ])('escapes an HTML title with %s', (scenario, story) => {
    const html = render({ ...story, title: '<img src=x onerror="alert(1)">' });
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    expect(html).not.toMatch(/<(img|b)[ >]/i);
  });

  it('keeps rendering the other stories when one URL is invalid', () => {
    renderer.renderStories(
      [
        { id: 1, title: 'Bad', url: 'javascript:alert(1)', time: 1700000000 },
        { id: 2, title: 'Good', url: 'https://example.com/good', time: 1700000000 },
      ],
      null
    );
    expect(container.innerHTML.match(/<article/g)).toHaveLength(2);
    expect(container.innerHTML).toContain('href="https://example.com/good"');
  });

  it('uses h3 titles under the h2 of a date group, and h2 titles without groups', () => {
    const stories = [{ id: 1, title: 'Title', time: 1700000000 }];
    renderer.renderStories(stories, [{ label: 'Oggi', stories }]);
    expect(container.innerHTML.match(/<h\d/g)).toEqual(['<h2', '<h3']);

    renderer.renderStories(stories, null);
    expect(container.innerHTML.match(/<h\d/g)).toEqual(['<h2']);
  });

  it('shows errors as alerts, so screen readers announce them', () => {
    container.querySelector = () => null;
    renderer.showError('Errore');
    expect(container.innerHTML).toContain('role="alert">Errore</div>');
  });

  it('escapes stories rendered inside date groups too', () => {
    const stories = [{ id: 1, title: '<b>Bold</b>', url: 'https://example.com', time: 1700000000 }];
    renderer.renderStories(stories, [{ label: 'Oggi', stories }]);
    expect(container.innerHTML).toContain('&lt;b&gt;Bold&lt;/b&gt;');
    expect(container.innerHTML).not.toContain('<b>');
  });
});
