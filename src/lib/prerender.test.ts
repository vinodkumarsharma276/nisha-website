import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prerenderSite } from '../../scripts/prerender';

const template = `<!doctype html><html><head><!--seo:start--><title>x</title><!--seo:end--></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>`;

let dir = '';
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function setup() {
  dir = await mkdtemp(path.join(tmpdir(), 'prerender-'));
  await writeFile(path.join(dir, 'index.html'), template);
  return dir;
}

const article = (n: number) => ({
  id: n,
  title: `GST tip ${n}`,
  excerpt: `Tip ${n}`,
  content: `<p>Body of tip ${n}</p>`,
  date: '',
  readTime: '2 min read',
  category: 'GST',
  views: '',
  created_at: `2026-06-${String(n).padStart(2, '0')}T00:00:00Z`,
});

function mockSupabase(blogs: unknown[], deadlines: unknown[]) {
  const fetchMock = vi.fn(async (url: string) =>
    new Response(JSON.stringify(url.includes('/rest/v1/blogs') ? blogs : deadlines)),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const read = (...parts: string[]) => readFile(path.join(dir, ...parts), 'utf8');

describe('prerenderSite', () => {
  it('writes pages, data files and sitemap from Supabase articles and deadlines', async () => {
    const out = await setup();
    const fetchMock = mockSupabase(
      Array.from({ length: 10 }, (_, i) => article(i + 1)),
      [{ id: 1, title: 'GSTR-3B', who: 'All', kind: 'GST', due_date: '2026-07-20' }],
    );

    const result = await prerenderSite(out, { supabaseUrl: 'https://db.example.co/', supabaseAnonKey: 'anon' }, new Date('2026-07-01T00:00:00Z'));

    expect(fetchMock).toHaveBeenCalledWith('https://db.example.co/rest/v1/blogs?select=*&order=created_at.desc', expect.anything());
    expect(fetchMock).toHaveBeenCalledWith(
      'https://db.example.co/rest/v1/compliance_deadlines?select=id,title,who,kind,due_date,original_date,note&due_date=gte.2026-07-01&order=due_date.asc',
      expect.anything(),
    );
    expect(result.articles).toBe(13); // 10 from Supabase + 3 built-in seed articles

    const articleHtml = await read('blog', 'gst-tip-10', 'index.html');
    expect(articleHtml).toContain('<link data-seo rel="canonical" href="https://canishasharma.com/blog/gst-tip-10/">');
    expect(articleHtml).toContain('<p>Body of tip 10</p>');
    expect(articleHtml).toContain('<script id="prerender-data" type="application/json">{"kind":"article"');

    const articleJson = JSON.parse(await read('data', 'blogs', 'post', 'gst-tip-10.json'));
    expect(articleJson.post.content).toBe('<p>Body of tip 10</p>');
    expect(articleJson.related).toHaveLength(3);

    // 13 articles â†’ list pages 1 and 2; page 2 is a real, crawlable page with a link back.
    const page1 = JSON.parse(await read('data', 'blogs', 'page-1.json'));
    expect(page1).toMatchObject({ page: 1, totalPages: 2, total: 13 });
    expect(JSON.stringify(page1)).not.toContain('Body of tip');
    const page2Html = await read('blog', 'page', '2', 'index.html');
    expect(page2Html).toContain('href="https://canishasharma.com/blog/page/2/"');
    expect(page2Html).toContain('rel="prev" href="/blog/"');
    const topicHtml = await read('blog', 'topic', 'gst', 'index.html');
    expect(topicHtml).toContain('GST articles');

    const home = JSON.parse(await read('data', 'home.json'));
    expect(home.latest.map((p: { title: string }) => p.title)).toEqual(['GST tip 10', 'GST tip 9', 'GST tip 8']);
    expect(home.deadlines).toEqual([expect.objectContaining({ title: 'GSTR-3B' })]);
    expect(await read('index.html')).toContain('"kind":"home"');

    const admin = await read('meadminblogs', 'index.html');
    expect(admin).toContain('noindex, nofollow');
    const sitemap = await read('sitemap.xml');
    expect(sitemap).toContain('https://canishasharma.com/blog/gst-tip-10/');
    expect(sitemap).toContain('https://canishasharma.com/blog/topic/gst/');
    expect(sitemap).not.toContain('/page/');
    expect(sitemap).not.toContain('meadmin');
  });

  it('continues without Supabase data locally but fails in strict (CI) mode', async () => {
    const out = await setup();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })));
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(prerenderSite(out, { supabaseUrl: 'https://db', supabaseAnonKey: 'k' })).resolves.toMatchObject({ articles: 3 });
    await writeFile(path.join(out, 'index.html'), template);
    await expect(prerenderSite(out, { supabaseUrl: 'https://db', supabaseAnonKey: 'k', strict: true })).rejects.toThrow(/Supabase/);
  });
});
