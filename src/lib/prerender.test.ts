import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prerenderSite } from '../../scripts/prerender';

const template = `<!doctype html><html><head><!--seo:start--><title>x</title><!--seo:end--></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>`;

let dir = '';
afterEach(async () => {
  vi.unstubAllGlobals();
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function setup() {
  dir = await mkdtemp(path.join(tmpdir(), 'prerender-'));
  await writeFile(path.join(dir, 'index.html'), template);
  return dir;
}

describe('prerenderSite', () => {
  it('writes a page per route plus sitemap, using articles from Supabase', async () => {
    const out = await setup();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: 1, title: 'Advance tax dates', excerpt: 'When to pay', content: '<p>15 June</p>', date: '', readTime: '2 min read', category: 'Tax Law', views: '', created_at: '2026-06-01T00:00:00Z' }])),
    );
    vi.stubGlobal('fetch', fetchMock);

    await prerenderSite(out, { supabaseUrl: 'https://db.example.co/', supabaseAnonKey: 'anon' });

    expect(fetchMock).toHaveBeenCalledWith('https://db.example.co/rest/v1/blogs?select=*&order=created_at.desc', expect.anything());
    const article = await readFile(path.join(out, 'blog', 'advance-tax-dates', 'index.html'), 'utf8');
    expect(article).toContain('<link data-seo rel="canonical" href="https://canishasharma.com/blog/advance-tax-dates/">');
    expect(article).toContain('<p>15 June</p>');
    expect(article).toContain('<script id="prerender-data" type="application/json">');
    const admin = await readFile(path.join(out, 'meadminblogs', 'index.html'), 'utf8');
    expect(admin).toContain('noindex, nofollow');
    const sitemap = await readFile(path.join(out, 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('https://canishasharma.com/blog/advance-tax-dates/');
    expect(sitemap).not.toContain('meadmin');
  });

  it('continues without Supabase articles locally but fails in strict (CI) mode', async () => {
    const out = await setup();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 500 })));
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(prerenderSite(out, { supabaseUrl: 'https://db', supabaseAnonKey: 'k' })).resolves.toMatchObject({ articles: 3 });
    await writeFile(path.join(out, 'index.html'), template);
    await expect(prerenderSite(out, { supabaseUrl: 'https://db', supabaseAnonKey: 'k', strict: true })).rejects.toThrow(/Supabase/);
  });
});
