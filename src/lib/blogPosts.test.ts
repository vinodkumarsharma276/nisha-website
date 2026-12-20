import { describe, expect, it } from 'vitest';
import { blogDateISO, mergeBlogs, slugify, withSlugs, type Blog } from './blogPosts';
import { legacyHashToPath } from './legacyUrl';

const blog = (title: string, extra: Partial<Blog> = {}): Blog => ({
  title,
  excerpt: '',
  content: '',
  date: '',
  readTime: '',
  category: '',
  views: '',
  ...extra,
});

describe('slugify', () => {
  it('makes readable URL slugs', () => {
    expect(slugify("Can You Save Tax by Investing in Your Wife’s Account? India’s Rules")).toBe(
      'can-you-save-tax-by-investing-in-your-wifes-account-indias-rules',
    );
    expect(slugify('GST & TDS: Café Owners’ Guide (2025–26)')).toBe('gst-and-tds-cafe-owners-guide-2025-26');
  });

  it('cuts long titles at a word boundary', () => {
    const slug = slugify('word '.repeat(40));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('withSlugs', () => {
  it('keeps slugs unique and falls back when a title has no Latin characters', () => {
    const posts = withSlugs([blog('Tax tips', { id: 7 }), blog('Tax tips!', { id: 9 }), blog('Tax tips?'), blog('कर योजना', { id: 3 })]);
    expect(posts.map((p) => p.slug)).toEqual(['tax-tips', 'tax-tips-9', 'tax-tips-2', 'article-3']);
  });

  it('mergeBlogs dedupes by title and puts the newest first', () => {
    const posts = mergeBlogs([blog('Old', { created_at: '2024-01-01' }), blog('New', { created_at: '2025-01-01' }), blog('Old', { created_at: '2024-02-02' })]);
    expect(posts.map((p) => [p.title, p.slug])).toEqual([
      ['New', 'new'],
      ['Old', 'old'],
    ]);
  });
});

describe('blogDateISO', () => {
  it('reads ISO timestamps and display dates without shifting the day', () => {
    expect(blogDateISO({ created_at: '2026-07-05T23:30:00+00:00', date: '' })).toBe('2026-07-05');
    expect(blogDateISO({ date: 'March 15, 2024' })).toBe('2024-03-15');
    expect(blogDateISO({ date: 'someday' })).toBeUndefined();
  });
});

describe('legacyHashToPath', () => {
  it('turns old hash routes into paths and leaves in-page anchors alone', () => {
    expect(legacyHashToPath('#/blog')).toBe('/blog');
    expect(legacyHashToPath('#/meadminblogs', '?x=1')).toBe('/meadminblogs?x=1');
    expect(legacyHashToPath('#contact')).toBeNull();
    expect(legacyHashToPath('')).toBeNull();
  });
});
