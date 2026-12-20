import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import BlogList from './BlogList';
import { clearDataCache } from '../lib/blogs';
import type { BlogPageData } from '../lib/siteData';

const summary = (n: number) => ({ slug: `post-${n}`, title: `Post ${n}`, excerpt: '', date: '', readTime: '2 min read', category: 'GST', views: '0' });
const topics = [
  { name: 'GST', slug: 'gst', count: 20 },
  { name: 'Tax Law', slug: 'tax-law', count: 4 },
];
const pageData = (page: number, topic: BlogPageData['topic'] = null): BlogPageData => ({
  kind: 'blog-page',
  page,
  totalPages: 3,
  total: 24,
  topic,
  topics,
  posts: [summary(page * 10 + 1), summary(page * 10 + 2)],
});

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        {['/blog', '/blog/page/:page', '/blog/topic/:topic', '/blog/topic/:topic/page/:page'].map((p) => (
          <Route key={p} path={p} element={<><BlogList /><Where /></>} />
        ))}
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  clearDataCache();
});

describe('BlogList', () => {
  it('loads one page of summaries and links to the other pages', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(pageData(2)), { headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);

    renderAt('/blog/page/2');

    expect(await screen.findByText('Post 21')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/data/blogs/page-2.json', expect.anything());
    expect(screen.getByRole('link', { name: /Newer/ })).toHaveAttribute('href', '/blog/');
    expect(screen.getByRole('link', { name: /Older/ })).toHaveAttribute('href', '/blog/page/3/');
    expect(screen.getByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page');
  });

  it('switches topic by navigating to the topic URL', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      new Response(JSON.stringify(url.includes('/topic/') ? pageData(1, topics[1]) : pageData(1)), { headers: { 'content-type': 'application/json' } }),
    ));

    renderAt('/blog');
    await userEvent.selectOptions(await screen.findByLabelText('Filter by topic'), 'tax-law');

    expect(screen.getByTestId('where')).toHaveTextContent('/blog/topic/tax-law/');
    expect(await screen.findByRole('heading', { name: 'Tax Law articles' })).toBeInTheDocument();
  });

  it('shows a not-found message for a page that does not exist', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>', { status: 404, headers: { 'content-type': 'text/html' } })));

    renderAt('/blog/page/99');

    expect(await screen.findByText("This page of articles doesn't exist.")).toBeInTheDocument();
  });
});
