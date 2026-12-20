import { afterEach, describe, expect, it, vi } from 'vitest';

const supabaseQuery = vi.hoisted(() => ({ limit: vi.fn() }));
vi.mock('./supabase', () => ({
  supabase: { from: () => ({ select: () => ({ order: () => ({ limit: supabaseQuery.limit }) }) }) },
}));

import { clearDataCache, loadArticle, loadBlogPage } from './blogs';

const json = (data: unknown) => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });

afterEach(() => {
  vi.unstubAllGlobals();
  supabaseQuery.limit.mockReset();
  clearDataCache();
});

describe('loadArticle', () => {
  it('reads the static article file and does not touch Supabase', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ kind: 'article', post: { slug: 'gst-basics', title: 'GST basics' }, related: [] }));
    vi.stubGlobal('fetch', fetchMock);

    const data = await loadArticle('gst-basics');

    expect(fetchMock).toHaveBeenCalledWith('/data/blogs/post/gst-basics.json', expect.anything());
    expect(data?.post.title).toBe('GST basics');
    expect(supabaseQuery.limit).not.toHaveBeenCalled();
  });

  it('looks up an article published after the last build in the newest few Supabase rows', async () => {
    // GitHub Pages answers a missing file with the HTML 404 page.
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 404, headers: { 'content-type': 'text/html' } })));
    supabaseQuery.limit.mockResolvedValue({ data: [{ id: 9, title: 'Brand New Post!', content: '<p>x</p>', readTime: '' }], error: null });

    const data = await loadArticle('brand-new-post');

    expect(supabaseQuery.limit).toHaveBeenCalledWith(5);
    expect(data?.post).toMatchObject({ slug: 'brand-new-post', title: 'Brand New Post!', readTime: '5 min read' });
    expect(await loadArticle('does-not-exist')).toBeNull();
  });
});

describe('loadBlogPage', () => {
  it('caches successful responses but retries after a failure', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValue(json({ kind: 'blog-page', page: 2, posts: [] }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await loadBlogPage(2, 'gst')).toBeNull();
    expect(await loadBlogPage(2, 'gst')).toMatchObject({ page: 2 });
    await loadBlogPage(2, 'gst');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith('/data/blogs/topic/gst/page-2.json', expect.anything());
  });
});
