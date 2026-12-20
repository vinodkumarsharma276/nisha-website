/**
 * Build step: after `vite build`, writes the static site that GitHub Pages serves to readers,
 * so public pages don't query Supabase:
 *
 *   dist/index.html                          home (structured data, latest articles + deadlines embedded)
 *   dist/blog/index.html                     article list, page 1 (also /blog/page/<n>/)
 *   dist/blog/topic/<topic>/index.html       article list for one topic (also …/page/<n>/)
 *   dist/blog/<slug>/index.html              one per article (content + data for an instant first paint)
 *   dist/data/…json                          the same data for in-app navigation (see src/lib/siteData.ts)
 *   dist/meadmin…/index.html                 admin pages, marked noindex
 *   dist/sitemap.xml
 *
 * Articles and upcoming deadlines are read from Supabase with the public anon key (SELECT only).
 * Publishing in the admin triggers a rebuild (supabase/site-rebuild-trigger.sql) and the site
 * also rebuilds daily (.github/workflows/deploy.yml). An article published since the last build
 * still opens: public/404.html hands it to the app, which looks it up in Supabase.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';
import { blogs as staticBlogs } from '../src/data/blogs';
import { blogPath, mergeBlogs, type Blog, type BlogPost } from '../src/lib/blogPosts';
import type { Deadline } from '../src/lib/deadlineRules';
import { blogListPages, blogListPath, buildSiteData, latestDate, type ArticleData, type HomeData, type SiteDataFile } from '../src/lib/siteData';
import {
  adminMeta,
  articleMeta,
  blogIndexMeta,
  buildSitemap,
  homeMeta,
  injectPrerenderData,
  injectRootHtml,
  renderArticleBody,
  renderBlogIndexBody,
  renderHomeNoscript,
  replaceSeoBlock,
  type SitemapEntry,
} from '../src/lib/seoMeta';

export const ADMIN_ROUTES = ['/meadminblogs/', '/meadminmessages/', '/meadmindeadlines/'];

export interface PrerenderOptions {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  /** Fail the build if Supabase can't be read (CI), instead of shipping a site without articles. */
  strict?: boolean;
}

async function supabaseSelect<T>({ supabaseUrl, supabaseAnonKey }: PrerenderOptions, query: string): Promise<T[]> {
  if (!supabaseUrl || !supabaseAnonKey) return [];
  const url = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/${query}`;
  const res = await fetch(url, { headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` } });
  if (!res.ok) throw new Error(`Supabase responded ${res.status} ${res.statusText}`);
  return (await res.json()) as T[];
}

export interface SourceData {
  posts: BlogPost[];
  deadlines: Deadline[];
}

/** Articles (merged with the built-in seed articles) and curated deadlines from today on. */
export async function loadSourceData(options: PrerenderOptions, today = new Date()): Promise<SourceData> {
  const read = async <T,>(what: string, query: string): Promise<T[]> => {
    try {
      return await supabaseSelect<T>(options, query);
    } catch (err) {
      if (options.strict) throw new Error(`[prerender] Could not load ${what} from Supabase: ${(err as Error).message}`, { cause: err });
      console.warn(`[prerender] Could not load ${what} from Supabase, continuing without them: ${(err as Error).message}`);
      return [];
    }
  };
  const todayISO = today.toISOString().slice(0, 10);
  const [remote, deadlines] = await Promise.all([
    read<Blog>('articles', 'blogs?select=*&order=created_at.desc'),
    read<Deadline>('deadlines', `compliance_deadlines?select=id,title,who,kind,due_date,original_date,note&due_date=gte.${todayISO}&order=due_date.asc`),
  ]);
  return { posts: mergeBlogs([...staticBlogs, ...remote]), deadlines };
}

const dataFile = (outDir: string, urlPath: string) => path.join(outDir, ...urlPath.split('/').filter(Boolean));

export async function prerenderSite(
  outDir: string,
  options: PrerenderOptions,
  today = new Date(),
): Promise<{ pages: number; articles: number; dataFiles: number }> {
  const template = await readFile(path.join(outDir, 'index.html'), 'utf8');
  const { posts, deadlines } = await loadSourceData(options, today);
  const files = buildSiteData(posts, deadlines, today);
  const byPath = new Map(files.map((f) => [f.path, f.data]));

  for (const file of files) {
    const target = dataFile(outDir, file.path);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, JSON.stringify(file.data));
  }

  let pages = 0;
  const write = async (route: string, html: string) => {
    const file = path.join(outDir, ...route.split('/').filter(Boolean), 'index.html');
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, html);
    pages++;
  };

  const home = byPath.get('/data/home.json') as HomeData;
  await write('/', injectPrerenderData(injectRootHtml(replaceSeoBlock(template, homeMeta()), renderHomeNoscript(posts)), home));

  for (const listing of blogListPages(files)) {
    const html = injectRootHtml(replaceSeoBlock(template, blogIndexMeta(listing)), renderBlogIndexBody(listing));
    await write(blogListPath(listing.page, listing.topic?.slug), injectPrerenderData(html, listing));
  }

  for (const post of posts) {
    const article = byPath.get(`/data/blogs/post/${post.slug}.json`) as ArticleData;
    const html = injectRootHtml(replaceSeoBlock(template, articleMeta(post)), renderArticleBody(post));
    await write(blogPath(post.slug), injectPrerenderData(html, article));
  }

  for (const route of ADMIN_ROUTES) await write(route, replaceSeoBlock(template, adminMeta(route)));

  const latest = latestDate(posts);
  const topicPages = blogListPages(files).filter((l) => l.topic && l.page === 1);
  const entries: SitemapEntry[] = [
    { path: '/', lastmod: latest },
    { path: blogPath(), lastmod: latest },
    ...topicPages.map((l) => ({ path: blogListPath(1, l.topic!.slug), lastmod: latestDate(posts.filter((p) => p.category === l.topic!.name)) })),
    ...posts.map((p) => ({ path: blogPath(p.slug), lastmod: latestDate([p]) })),
  ];
  await writeFile(path.join(outDir, 'sitemap.xml'), buildSitemap(entries));

  return { pages, articles: posts.length, dataFiles: files.length };
}

/** Builds the /data/*.json files in memory for the dev server (refreshed every 30 seconds). */
function devDataServer(options: PrerenderOptions) {
  let cached: { at: number; files: Promise<Map<string, SiteDataFile['data']>> } | null = null;
  return async (urlPath: string) => {
    if (!cached || Date.now() - cached.at > 30_000) {
      const files = loadSourceData({ ...options, strict: false }).then(({ posts, deadlines }) =>
        new Map(buildSiteData(posts, deadlines).map((f) => [f.path, f.data])),
      );
      cached = { at: Date.now(), files };
    }
    return (await cached.files).get(urlPath);
  };
}

export function prerender(options: PrerenderOptions): Plugin {
  let outDir = 'dist';
  let isBuild = false;
  return {
    name: 'nisha-prerender',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      isBuild = config.command === 'build';
    },
    configureServer(server) {
      const lookup = devDataServer(options);
      server.middlewares.use(async (req, res, next) => {
        const urlPath = req.url?.split('?')[0] ?? '';
        if (!urlPath.startsWith('/data/')) return next();
        try {
          const data = await lookup(urlPath);
          res.statusCode = data ? 200 : 404;
          res.setHeader('Content-Type', data ? 'application/json' : 'text/plain');
          res.end(data ? JSON.stringify(data) : 'Not found');
        } catch (err) {
          next(err);
        }
      });
    },
    async closeBundle(error) {
      // Vite also calls closeBundle when the dev server stops.
      if (error || !isBuild) return;
      const { pages, articles, dataFiles } = await prerenderSite(outDir, options);
      console.log(`[prerender] wrote ${pages} pages (${articles} articles), ${dataFiles} data files and sitemap.xml`);
    },
  };
}
