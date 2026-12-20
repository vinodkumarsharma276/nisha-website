import { supabase } from './supabase';
import { slugify, type Blog } from './blogPosts';
import { dataUrl, type ArticleData, type BlogPageData, type HomeData, type SiteData } from './siteData';
import { readPrerenderData } from './seo';

/**
 * Public pages read the static JSON files written at build time (see lib/siteData.ts),
 * served by GitHub Pages. Supabase is only asked for an article that was published after
 * the last build.
 */

const cache = new Map<string, Promise<unknown>>();

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function load<T>(url: string): Promise<T | null> {
  let hit = cache.get(url) as Promise<T | null> | undefined;
  if (!hit) {
    hit = getJson<T>(url);
    cache.set(url, hit);
    // Don't keep failures around: a retry after a network blip should go back to the server.
    hit.then((v) => v === null && cache.delete(url));
  }
  return hit;
}

/** Data the build embedded in this page, if it is of the expected kind and passes `matches`. */
export function embedded<T extends SiteData>(kind: T['kind'], matches: (data: T) => boolean = () => true): T | null {
  const data = readPrerenderData<SiteData>();
  return data?.kind === kind && matches(data as T) ? (data as T) : null;
}

export const loadHomeData = () => load<HomeData>(dataUrl.home());

export const loadBlogPage = (page: number, topic?: string | null) => load<BlogPageData>(dataUrl.blogPage(page, topic));

export async function loadArticle(slug: string): Promise<ArticleData | null> {
  return (await load<ArticleData>(dataUrl.article(slug))) ?? fetchUnbuiltArticle(slug);
}

/** How many of the newest articles to check for one that isn't in the static files yet. */
const RECENT_LOOKUP = 5;

async function fetchUnbuiltArticle(slug: string): Promise<ArticleData | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('blogs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(RECENT_LOOKUP);
  if (error || !data) return null;
  const blog = (data as Blog[]).find((b) => slugify(b.title) === slug);
  return blog ? { kind: 'article', post: { ...blog, readTime: blog.readTime || '5 min read', slug }, related: [] } : null;
}

/** For tests. */
export function clearDataCache() {
  cache.clear();
}
