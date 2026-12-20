import { describe, expect, it } from 'vitest';
import { mergeBlogs, type Blog } from './blogPosts';
import type { Deadline } from './deadlineRules';
import { pickUpcomingDeadlines } from './deadlineRules';
import { BLOG_PAGE_SIZE, blogListPath, buildSiteData, dataUrl, relatedArticles, summarize, type ArticleData, type BlogPageData, type HomeData } from './siteData';

const blog = (n: number, category: string): Blog => ({
  id: n,
  title: `Article ${n}`,
  excerpt: `Excerpt ${n}`,
  content: `<p>Body ${n}</p>`,
  date: '',
  readTime: '3 min read',
  category,
  views: '0',
  created_at: `2026-01-${String(n).padStart(2, '0')}T00:00:00Z`,
});

// 20 articles: 12 GST, 8 Tax Law; newest is Article 20.
const posts = mergeBlogs(Array.from({ length: 20 }, (_, i) => blog(i + 1, i % 5 < 3 ? 'GST' : 'Tax Law')));
const deadline = (due_date: string, title = due_date): Deadline => ({ title, who: 'All', kind: 'GST', due_date });

const files = buildSiteData(posts, [deadline('2026-03-01'), deadline('2026-02-01'), deadline('2026-01-01')], new Date('2026-01-15T00:00:00Z'));
const get = <T,>(path: string) => files.find((f) => f.path === path)?.data as T | undefined;

describe('blogListPath', () => {
  it('builds list URLs for pages and topics', () => {
    expect(blogListPath()).toBe('/blog/');
    expect(blogListPath(2)).toBe('/blog/page/2/');
    expect(blogListPath(1, 'gst')).toBe('/blog/topic/gst/');
    expect(blogListPath(3, 'tax-law')).toBe('/blog/topic/tax-law/page/3/');
  });
});

describe('buildSiteData', () => {
  it('home has the 3 newest summaries and only upcoming deadlines, soonest first', () => {
    const home = get<HomeData>(dataUrl.home())!;
    expect(home.latest.map((p) => p.title)).toEqual(['Article 20', 'Article 19', 'Article 18']);
    expect(home.latest[0]).not.toHaveProperty('content');
    expect(home.deadlines.map((d) => d.due_date)).toEqual(['2026-02-01', '2026-03-01']);
  });

  it('paginates the full list without article text', () => {
    const pages = [1, 2, 3].map((n) => get<BlogPageData>(dataUrl.blogPage(n)));
    expect(pages[2]).toMatchObject({ page: 3, totalPages: 3, total: 20, topic: null });
    expect(pages.map((p) => p!.posts.length)).toEqual([BLOG_PAGE_SIZE, BLOG_PAGE_SIZE, 2]);
    expect(get(dataUrl.blogPage(4))).toBeUndefined();
    expect(JSON.stringify(pages)).not.toContain('<p>Body');
    expect(pages[0]!.topics).toEqual([
      { name: 'Tax Law', slug: 'tax-law', count: 8 },
      { name: 'GST', slug: 'gst', count: 12 },
    ]);
  });

  it('paginates each topic separately', () => {
    const gst2 = get<BlogPageData>(dataUrl.blogPage(2, 'gst'))!;
    expect(gst2).toMatchObject({ page: 2, totalPages: 2, total: 12, topic: { slug: 'gst' } });
    expect(gst2.posts).toHaveLength(3);
    expect(gst2.posts.every((p) => p.category === 'GST')).toBe(true);
    expect(get<BlogPageData>(dataUrl.blogPage(1, 'tax-law'))!.totalPages).toBe(1);
  });

  it('writes one full article per post with same-topic related articles', () => {
    const article = get<ArticleData>(dataUrl.article('article-20'))!;
    expect(article.post.content).toBe('<p>Body 20</p>');
    expect(article.related).toHaveLength(3);
    expect(article.related.every((p) => p.category === article.post.category && p.slug !== 'article-20')).toBe(true);
  });

  it('still writes an empty first page when there are no articles', () => {
    const empty = buildSiteData([], []);
    expect(empty.find((f) => f.path === dataUrl.blogPage(1))?.data).toMatchObject({ total: 0, totalPages: 1, posts: [] });
  });
});

describe('relatedArticles', () => {
  it('tops up with other topics when a topic has too few articles', () => {
    const summaries = posts.map(summarize);
    const lone = { slug: 'lone', category: 'Compliance' };
    expect(relatedArticles(lone, summaries).map((p) => p.title)).toEqual(['Article 20', 'Article 19', 'Article 18']);
  });
});

describe('pickUpcomingDeadlines', () => {
  const today = new Date(2026, 0, 15);

  it('picks the next curated dates from today, ignoring past ones', () => {
    const curated = [deadline('2026-01-14'), deadline('2026-01-20'), deadline('2026-01-15'), deadline('2026-02-10')];
    const { items, source } = pickUpcomingDeadlines(curated, today, 2);
    expect(source).toBe('db');
    expect(items.map((d) => d.due_date)).toEqual(['2026-01-15', '2026-01-20']);
  });

  it('falls back to standard dates when nothing curated is upcoming', () => {
    const { items, source } = pickUpcomingDeadlines([deadline('2026-01-01')], today, 3);
    expect(source).toBe('standard');
    expect(items).toHaveLength(3);
    expect(items.every((d) => d.due_date >= '2026-01-15')).toBe(true);
  });

  it('tops up a short curated list with later standard dates', () => {
    const { items } = pickUpcomingDeadlines([deadline('2026-01-20', 'Curated')], today, 3);
    expect(items[0].title).toBe('Curated');
    expect(items).toHaveLength(3);
    expect(items.slice(1).every((d) => d.due_date > '2026-01-20')).toBe(true);
  });
});
