import { useEffect, useState } from 'react';
import { Calendar, Clock, ArrowRight, Eye, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { embedded, loadBlogPage } from '../lib/blogs';
import { blogPath } from '../lib/blogPosts';
import { blogListPath, type BlogPageData } from '../lib/siteData';
import { useSeo } from '../lib/seo';
import { blogIndexMeta, notFoundMeta } from '../lib/seoMeta';
import { trackEvent } from '../lib/analytics';
import { categoryColors } from '../data/blogs';

/** Page numbers to show: all when few, otherwise first, last and the current neighbourhood. */
function pageNumbers(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const keep = new Set([1, total, page - 1, page, page + 1].filter((n) => n >= 1 && n <= total));
  const out: (number | '…')[] = [];
  [...keep].sort((a, b) => a - b).forEach((n, i, arr) => {
    if (i > 0 && n - arr[i - 1] > 1) out.push('…');
    out.push(n);
  });
  return out;
}

const BlogList = () => {
  const params = useParams();
  const navigate = useNavigate();
  const topic = params.topic ?? null;
  const pageParam = params.page;
  const page = pageParam === undefined ? 1 : /^\d+$/.test(pageParam) ? Number(pageParam) : NaN;
  const key = `${topic ?? ''}|${page}`;

  // Pre-rendered list pages carry their data; other pages load /data/blogs/…/page-<n>.json.
  const [state, setState] = useState<{ key: string; data: BlogPageData | null } | null>(() => {
    const data = embedded<BlogPageData>('blog-page', (d) => d.page === page && (d.topic?.slug ?? null) === topic);
    return data ? { key, data } : null;
  });

  useEffect(() => {
    if (state?.key === key || !Number.isInteger(page) || page < 1) return;
    let active = true;
    loadBlogPage(page, topic).then((data) => active && setState({ key, data }));
    return () => {
      active = false;
    };
  }, [key, page, topic, state?.key]);

  const current = state?.key === key ? state.data : undefined;
  const notFound = state?.key === key && !current;

  useSeo(current ? blogIndexMeta(current) : notFound ? notFoundMeta(blogListPath(page, topic)) : null);

  if (pageParam !== undefined && page === 1) return <Navigate to={blogListPath(1, topic)} replace />;

  const topics = current?.topics ?? [];
  const posts = current?.posts ?? [];

  return (
    <div className="min-h-screen bg-[#f1f5f9] pt-16">
      <div className="container mx-auto px-4 sm:px-6 py-12">
        {/* Page Header */}
        <div className="max-w-3xl mx-auto text-center mb-12">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-[#0f172a] mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to home
          </Link>

          <p className="text-[#0e7490] font-semibold text-sm tracking-widest uppercase mb-3">Insights &amp; Articles</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0f172a] mb-4">
            {current?.topic ? `${current.topic.name} articles` : 'Blogs by Nisha'}
          </h1>
          <p className="text-gray-600 text-lg">
            Practical guides on GST, tax planning, compliance, and financial management for Indian businesses and professionals.
          </p>
        </div>

        {/* Filter controls */}
        {topics.length > 0 && (
          <div className="max-w-6xl mx-auto mb-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="category-filter" className="text-sm text-gray-500">Filter by topic</label>
              <select
                id="category-filter"
                value={topic ?? ''}
                onChange={(e) => {
                  const next = e.target.value || null;
                  trackEvent('blog_filter', { category: topics.find((t) => t.slug === next)?.name ?? 'All' });
                  navigate(blogListPath(1, next));
                }}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0e7490]"
              >
                <option value="">All</option>
                {topics.map((t) => (
                  <option key={t.slug} value={t.slug}>{t.name} ({t.count})</option>
                ))}
              </select>
            </div>
            {current && <p className="text-xs text-gray-500">{current.total} article{current.total === 1 ? '' : 's'}</p>}
          </div>
        )}

        {!current && !notFound && <div className="text-center py-8 text-gray-500">Loading articles…</div>}
        {notFound && (
          <div className="text-center py-8 text-gray-500">
            <p>This page of articles doesn't exist.</p>
            <Link to={blogPath()} className="mt-4 inline-block text-[#0e7490] underline">See all articles</Link>
          </div>
        )}
        {current && posts.length === 0 && (
          <p className="text-center text-gray-500 py-8">No articles found for this topic.</p>
        )}

        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {posts.map((blog) => (
            <article
              key={blog.slug}
              className="bg-white rounded-2xl border border-gray-200 overflow-hidden card-hover flex flex-col group"
            >
              <Link to={blogPath(blog.slug)} className="p-6 flex flex-col flex-1">
                <div className="flex items-center justify-between mb-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${categoryColors[blog.category] || 'bg-gray-100 text-gray-700'}`}>
                    {blog.category}
                  </span>
                  <div className="flex items-center text-gray-400 text-xs">
                    <Eye className="w-3.5 h-3.5 mr-1" />
                    {blog.views}
                  </div>
                </div>

                <h2 className="text-lg font-semibold text-[#0f172a] mb-3 line-clamp-2 group-hover:text-[#0e7490] transition-colors">
                  {blog.title}
                </h2>

                <p className="text-sm text-gray-500 mb-4 line-clamp-3 flex-1">
                  {blog.excerpt}
                </p>

                <div className="flex items-center justify-between text-xs text-gray-400 mb-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center">
                    <Calendar className="w-3.5 h-3.5 mr-1.5" />
                    {blog.date}
                  </div>
                  <div className="flex items-center">
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                    {blog.readTime}
                  </div>
                </div>

                <div className="flex items-center text-[#0f172a] font-medium text-sm group-hover:text-[#0e7490] transition-colors">
                  Read full article
                  <ArrowRight className="w-4 h-4 ml-1.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            </article>
          ))}
        </div>

        {current && current.totalPages > 1 && (
          <nav aria-label="Pagination" className="max-w-6xl mx-auto mt-12 flex items-center justify-center gap-1.5 text-sm">
            {page > 1 ? (
              <Link to={blogListPath(page - 1, topic)} rel="prev" className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-gray-600 hover:bg-white">
                <ChevronLeft className="w-4 h-4" /> Newer
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-2 text-gray-300"><ChevronLeft className="w-4 h-4" /> Newer</span>
            )}
            {pageNumbers(page, current.totalPages).map((n, i) =>
              n === '…' ? (
                <span key={`gap-${i}`} className="px-2 text-gray-400">…</span>
              ) : (
                <Link
                  key={n}
                  to={blogListPath(n, topic)}
                  aria-current={n === page ? 'page' : undefined}
                  className={`min-w-9 px-3 py-2 rounded-lg text-center ${n === page ? 'bg-[#0e7490] text-white font-semibold' : 'text-gray-600 hover:bg-white'}`}
                >
                  {n}
                </Link>
              ),
            )}
            {page < current.totalPages ? (
              <Link to={blogListPath(page + 1, topic)} rel="next" className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-gray-600 hover:bg-white">
                Older <ChevronRight className="w-4 h-4" />
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-2 text-gray-300">Older <ChevronRight className="w-4 h-4" /></span>
            )}
          </nav>
        )}
      </div>
    </div>
  );
};

export default BlogList;
