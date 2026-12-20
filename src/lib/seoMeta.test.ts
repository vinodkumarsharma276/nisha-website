import { describe, expect, it } from 'vitest';
import { mergeBlogs } from './blogPosts';
import { applySeo } from './seo';
import {
  articleMeta,
  buildSitemap,
  homeMeta,
  injectRootHtml,
  jsonForScript,
  renderSeoTags,
  replaceSeoBlock,
  sanitizeArticleHtml,
} from './seoMeta';

const [post] = mergeBlogs([
  {
    title: 'GST basics for "new" sellers',
    excerpt: '',
    content: '<h2>Intro</h2><p>Register for GST once turnover crosses the limit.</p><script>alert(1)</script>',
    date: 'March 15, 2024',
    readTime: '4 min read',
    category: 'GST',
    views: '',
  },
]);

describe('renderSeoTags', () => {
  it('renders canonical, social and structured-data tags with escaped values', () => {
    const html = renderSeoTags(articleMeta(post));
    expect(html).toContain('<title data-seo>GST basics for &quot;new&quot; sellers | Nisha Sharma</title>');
    expect(html).toContain('<link data-seo rel="canonical" href="https://canishasharma.com/blog/gst-basics-for-new-sellers/">');
    expect(html).toContain('property="og:type" content="article"');
    expect(html).toContain('"@type":"BlogPosting"');
    expect(html).toContain('"datePublished":"2024-03-15"');
    // Description falls back to the article text when there is no excerpt.
    expect(html).toContain('name="description" content="Intro Register for GST once turnover crosses the limit.');
  });

  it('marks noindex pages and leaves out canonical / social tags', () => {
    const html = renderSeoTags({ path: '/meadminblogs/', title: 'Admin', description: 'x', noindex: true });
    expect(html).toContain('content="noindex, nofollow"');
    expect(html).not.toContain('canonical');
    expect(html).not.toContain('og:');
  });

  it('home page includes local-business and FAQ structured data', () => {
    const html = renderSeoTags(homeMeta());
    expect(html).toContain('"AccountingService"');
    expect(html).toContain('"addressLocality":"Mayur Vihar Phase-3"');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).not.toMatch(/chartered accountant/i);
  });
});

describe('HTML helpers', () => {
  it('jsonForScript cannot close the surrounding script tag', () => {
    expect(jsonForScript({ t: '</script><script>alert(1)</script>' })).not.toContain('</script>');
  });

  it('sanitizeArticleHtml removes active content but keeps formatting', () => {
    const html = sanitizeArticleHtml('<p onclick="x()">Hi <a href="javascript:alert(1)">l</a></p><iframe src="x"></iframe><script>bad()</script><strong>ok</strong>');
    expect(html).toBe('<p>Hi <a href="#">l</a></p><strong>ok</strong>');
  });

  it('replaceSeoBlock and injectRootHtml rewrite the page template', () => {
    const template = '<head><!--seo:start--><title>Old</title><!--seo:end--></head><body><div id="root"></div></body>';
    const html = injectRootHtml(replaceSeoBlock(template, homeMeta()), '<p>static</p>');
    expect(html).not.toContain('<title>Old</title>');
    expect(html).toContain('<title data-seo>Tax &amp; GST Consultant');
    expect(html).toContain('<div id="root"><p>static</p></div>');
    expect(() => replaceSeoBlock('<head></head>', homeMeta())).toThrow(/markers/);
  });

  it('buildSitemap lists absolute URLs', () => {
    const xml = buildSitemap([{ path: '/' }, { path: '/blog/a/', lastmod: '2024-01-01' }]);
    expect(xml).toContain('<loc>https://canishasharma.com/</loc>');
    expect(xml).toContain('<loc>https://canishasharma.com/blog/a/</loc>\n    <lastmod>2024-01-01</lastmod>');
  });
});

describe('applySeo', () => {
  it('replaces the previous page tags in <head>', () => {
    document.head.innerHTML = '<!--seo:start--><title data-seo>Old</title><meta data-seo name="description" content="old"><!--seo:end--><link rel="stylesheet" href="x.css">';
    applySeo(articleMeta(post));
    applySeo(homeMeta());
    expect(document.title).toMatch(/^Tax & GST Consultant/);
    expect(document.head.querySelectorAll('title')).toHaveLength(1);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://canishasharma.com/');
    expect(document.head.lastElementChild?.getAttribute('href')).toBe('x.css');
  });
});
