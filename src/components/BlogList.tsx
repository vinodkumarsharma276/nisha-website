import { useState, useEffect, useMemo } from 'react';
import { Calendar, Clock, ArrowRight, Eye, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchBlogs } from '../lib/blogs';
import { blogPath, type BlogPost } from '../lib/blogPosts';
import { readPrerenderData, useSeo } from '../lib/seo';
import { blogIndexMeta } from '../lib/seoMeta';
import { trackEvent } from '../lib/analytics';
import { categoryColors } from '../data/blogs';

export interface BlogIndexPrerenderData {
  posts: BlogPost[];
}

const BlogList = () => {
  // The build step embeds the list in /blog/index.html so it shows before the live fetch returns.
  const [blogList, setBlogList] = useState<BlogPost[]>(() => readPrerenderData<BlogIndexPrerenderData>()?.posts ?? []);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');

  const loadBlogs = async () => {
    setLoading(true);
    const all = await fetchBlogs();
    setBlogList(all);
    setLoading(false);
  };

  useEffect(() => {
    loadBlogs();
  }, []);

  useSeo(blogIndexMeta(blogList));

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(blogList.map((b) => b.category).filter(Boolean)))],
    [blogList]
  );

  const visibleBlogs = useMemo(
    () => (category === 'All' ? blogList : blogList.filter((b) => b.category === category)),
    [blogList, category]
  );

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
            Blogs by Nisha
          </h1>
          <p className="text-gray-600 text-lg">
            Practical guides on GST, tax planning, compliance, and financial management for Indian businesses and professionals.
          </p>
        </div>

        {/* Filter controls */}
        <div className="max-w-6xl mx-auto mb-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <label htmlFor="category-filter" className="text-sm text-gray-500">Filter by topic</label>
            <select
              id="category-filter"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                trackEvent('blog_filter', { category: e.target.value });
              }}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0e7490]"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <button
            onClick={loadBlogs}
            disabled={loading}
            className="text-xs text-gray-500 hover:text-[#0e7490] underline disabled:opacity-50"
            title="Refresh list to see the latest articles"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {/* Blog Grid - Full List */}
        {loading && blogList.length === 0 && <div className="text-center py-8 text-gray-500">Loading blogs...</div>}
        {!loading && visibleBlogs.length === 0 && (
          <p className="text-center text-gray-500 py-8">No articles found for this topic.</p>
        )}
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {visibleBlogs.map((blog) => (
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
      </div>

    </div>
  );
};

export default BlogList;