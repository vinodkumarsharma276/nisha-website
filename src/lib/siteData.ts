/**
 * Static data files the build writes next to the pre-rendered pages, so public pages read
 * small JSON files from GitHub Pages instead of querying Supabase on every visit:
 *
 *   /data/home.json                              3 latest article summaries + upcoming deadlines
 *   /data/blogs/page-<n>.json                    one page of article summaries (no article text)
 *   /data/blogs/topic/<topic>/page-<n>.json      the same, filtered by topic
 *   /data/blogs/post/<slug>.json                 one full article + related summaries
 *
 * Pure (no DOM, no env): shared by the browser, the build step and the dev-server middleware.
 */
import { blogDateISO, slugify, type BlogPost } from './blogPosts';
import type { Deadline } from './deadlineRules';

export const BLOG_PAGE_SIZE = 9;
export const HOME_LATEST_COUNT = 3;
export const RELATED_COUNT = 3;

export type BlogSummary = Omit<BlogPost, 'content'>;

export interface BlogTopic {
  name: string;
  slug: string;
  count: number;
}

export interface HomeData {
  kind: 'home';
  latest: BlogSummary[];
  /** Curated deadlines due on or after the build date; the page picks the next few by today's date. */
  deadlines: Deadline[];
}

export interface BlogPageData {
  kind: 'blog-page';
  page: number;
  totalPages: number;
  total: number;
  topic: BlogTopic | null;
  topics: BlogTopic[];
  posts: BlogSummary[];
}

export interface ArticleData {
  kind: 'article';
  post: BlogPost;
  related: BlogSummary[];
}

export type SiteData = HomeData | BlogPageData | ArticleData;

export const dataUrl = {
  home: () => '/data/home.json',
  blogPage: (page = 1, topic?: string | null) =>
    topic ? `/data/blogs/topic/${topic}/page-${page}.json` : `/data/blogs/page-${page}.json`,
  article: (slug: string) => `/data/blogs/post/${slug}.json`,
};

/** URL of a page of the article list: /blog/, /blog/page/2/, /blog/topic/gst/, /blog/topic/gst/page/2/ */
export function blogListPath(page = 1, topic?: string | null): string {
  const base = topic ? `/blog/topic/${topic}/` : '/blog/';
  return page > 1 ? `${base}page/${page}/` : base;
}

export function summarize(post: BlogPost): BlogSummary {
  const summary: Partial<BlogPost> = { ...post };
  delete summary.content;
  return summary as BlogSummary;
}

export function blogTopics(posts: BlogPost[]): BlogTopic[] {
  const counts = new Map<string, number>();
  for (const p of posts) if (p.category) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return [...counts.entries()].map(([name, count]) => ({ name, slug: slugify(name), count }));
}

export interface SiteDataFile {
  /** URL path of the JSON file, e.g. /data/blogs/page-1.json */
  path: string;
  data: SiteData;
}

/** Every static data file for the site. `posts` must already be merged and sorted newest-first. */
export function buildSiteData(posts: BlogPost[], deadlines: Deadline[], today = new Date()): SiteDataFile[] {
  const summaries = posts.map(summarize);
  const topics = blogTopics(posts);
  const todayISO = today.toISOString().slice(0, 10);
  const files: SiteDataFile[] = [];

  files.push({
    path: dataUrl.home(),
    data: {
      kind: 'home',
      latest: summaries.slice(0, HOME_LATEST_COUNT),
      deadlines: deadlines.filter((d) => d.due_date >= todayISO).sort((a, b) => a.due_date.localeCompare(b.due_date)),
    },
  });

  const listings: { topic: BlogTopic | null; items: BlogSummary[] }[] = [
    { topic: null, items: summaries },
    ...topics.map((topic) => ({ topic, items: summaries.filter((s) => s.category === topic.name) })),
  ];
  for (const { topic, items } of listings) {
    const totalPages = Math.max(1, Math.ceil(items.length / BLOG_PAGE_SIZE));
    for (let page = 1; page <= totalPages; page++) {
      files.push({
        path: dataUrl.blogPage(page, topic?.slug),
        data: {
          kind: 'blog-page',
          page,
          totalPages,
          total: items.length,
          topic,
          topics,
          posts: items.slice((page - 1) * BLOG_PAGE_SIZE, page * BLOG_PAGE_SIZE),
        },
      });
    }
  }

  for (const post of posts) {
    files.push({ path: dataUrl.article(post.slug), data: { kind: 'article', post, related: relatedArticles(post, summaries) } });
  }

  return files;
}

/** Same-topic articles first, then the newest others. */
export function relatedArticles(post: Pick<BlogPost, 'slug' | 'category'>, summaries: BlogSummary[], count = RELATED_COUNT): BlogSummary[] {
  const others = summaries.filter((s) => s.slug !== post.slug);
  const sameTopic = post.category ? others.filter((s) => s.category === post.category) : [];
  return [...sameTopic, ...others.filter((s) => !sameTopic.includes(s))].slice(0, count);
}

/** Pages of the article list to pre-render (one per data file). */
export function blogListPages(files: SiteDataFile[]): BlogPageData[] {
  return files.map((f) => f.data).filter((d): d is BlogPageData => d.kind === 'blog-page');
}

/** Latest article date, for sitemap <lastmod>. */
export function latestDate(posts: BlogPost[]): string | undefined {
  return posts.map(blogDateISO).filter(Boolean).sort().pop();
}
