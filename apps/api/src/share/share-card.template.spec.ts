import { describe, expect, it } from 'vitest';
import { oneLine, shareCardHtml } from './share-card.template';

describe('share card template', () => {
  it('escapes the texts it shows', () => {
    const html = shareCardHtml({
      title: '<script>alert(1)</script>',
      line: 'A & B "quoted"',
      image: null,
    });
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A &amp; B &quot;quoted&quot;');
  });

  it('inlines the brand fonts and falls back to the sky gradient without an image', () => {
    const html = shareCardHtml({ title: 'T', line: 'L', image: null });
    expect(html).toContain("font-family:'Quicksand'");
    expect(html).toContain('data:font/woff2;base64,');
    expect(html).toContain('linear-gradient');
  });

  it('takes the first sentence, cut at a word', () => {
    expect(oneLine('Flying is freedom. The lake is calm.')).toBe('Flying is freedom.');
    const long = oneLine(`${'word '.repeat(40)}end.`, 50);
    expect(long.length).toBeLessThanOrEqual(53);
    expect(long.endsWith('...')).toBe(true);
    expect(long).not.toMatch(/wor\.\.\.$/);
  });
});
