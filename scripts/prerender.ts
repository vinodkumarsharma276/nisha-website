/**
 * Build step: after `vite build`, writes one HTML file per public route so search engines
 * and link previews (WhatsApp, LinkedIn, X) get the right title, description, canonical URL,
 * structured data and content without running JavaScript. Also writes sitemap.xml.
 *
 *   dist/index.html                 home (structured data + <noscript> summary)
 *   dist/blog/index.html            article list
 *   dist/blog/<slug>/index.html     one per article (content + data for an instant first paint)
 *   dist/meadmin…/index.html        admin pages, marked noindex
 *   dist/sitemap.xml
 *
 * Articles are read from Supabase with the public anon key (SELECT only). Articles published
 * after a build still open (public/404.html hands them to the app) and are added to the
 * sitemap by the next build — see the daily schedule in .github/workflows/deploy.yml.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';
import { blogs as staticBlogs } from '../src/data/blogs';
import { blogDateISO, blogPath, mergeBlogs, type Blog, type BlogPost } from '../src/lib/blogPosts';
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

async function fetchPublishedBlogs({ supabaseUrl, supabaseAnonKey }: PrerenderOptions): Promise<Blog[]> {
  if (!supabaseUrl || !supabaseAnonKey) return [];
  const url = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/blogs?select=*&order=created_at.desc`;
  const res = await fetch(url, { headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` } });
  if (!res.ok) throw new Error(`Supabase responded ${res.status} ${res.statusText}`);
  return (await res.json()) as Blog[];
}

const withoutContent = (p: BlogPost): BlogPost => ({ ...p, content: '' });

export async function prerenderSite(outDir: string, options: PrerenderOptions): Promise<{ pages: number; articles: number }> {
  const template = await readFile(path.join(outDir, 'index.html'), 'utf8');

  let remote: Blog[] = [];
  try {
    remote = await fetchPublishedBlogs(options);
  } catch (err) {
    if (options.strict) throw new Error(`[prerender] Could not load articles from Supabase: ${(err as Error).message}`, { cause: err });
    console.warn(`[prerender] Could not load articles from Supabase, continuing with built-in articles only: ${(err as Error).message}`);
  }
  const posts = mergeBlogs([...staticBlogs, ...remote]);

  let pages = 0;
  const write = async (route: string, html: string) => {
    const file = path.join(outDir, ...route.split('/').filter(Boolean), 'index.html');
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, html);
    pages++;
  };

  await write('/', injectRootHtml(replaceSeoBlock(template, homeMeta()), renderHomeNoscript(posts)));

  const list = posts.map(withoutContent);
  await write(
    blogPath(),
    injectPrerenderData(injectRootHtml(replaceSeoBlock(template, blogIndexMeta(posts)), renderBlogIndexBody(posts)), { posts: list }),
  );

  for (const post of posts) {
    const related = list.filter((p) => p.slug !== post.slug).slice(0, 3);
    const html = injectRootHtml(replaceSeoBlock(template, articleMeta(post)), renderArticleBody(post));
    await write(blogPath(post.slug), injectPrerenderData(html, { post, related }));
  }

  for (const route of ADMIN_ROUTES) await write(route, replaceSeoBlock(template, adminMeta(route)));

  const latest = posts.map(blogDateISO).filter(Boolean).sort().pop();
  const entries: SitemapEntry[] = [
    { path: '/', lastmod: latest },
    { path: blogPath(), lastmod: latest },
    ...posts.map((p) => ({ path: blogPath(p.slug), lastmod: blogDateISO(p) })),
  ];
  await writeFile(path.join(outDir, 'sitemap.xml'), buildSitemap(entries));

  return { pages, articles: posts.length };
}

export function prerender(options: PrerenderOptions): Plugin {
  let outDir = 'dist';
  return {
    name: 'nisha-prerender',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async closeBundle(error) {
      if (error) return;
      const { pages, articles } = await prerenderSite(outDir, options);
      console.log(`[prerender] wrote ${pages} pages (${articles} articles) and sitemap.xml`);
    },
  };
}
