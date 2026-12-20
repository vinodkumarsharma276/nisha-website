import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Calendar, Clock } from 'lucide-react';
import { fetchBlogs } from '../lib/blogs';
import { blogPath, type BlogPost } from '../lib/blogPosts';
import { readPrerenderData, useSeo } from '../lib/seo';
import { articleMeta, notFoundMeta } from '../lib/seoMeta';
import { trackEvent } from '../lib/analytics';
import { categoryColors } from '../data/blogs';

export interface ArticlePrerenderData {
  post: BlogPost;
  related: BlogPost[];
}

function initialArticle(slug: string | undefined): ArticlePrerenderData | null {
  const data = readPrerenderData<Partial<ArticlePrerenderData>>();
  return data?.post && data.post.slug === slug ? { post: data.post, related: data.related ?? [] } : null;
}

const BlogArticle = () => {
  const { slug } = useParams();
  const [prerendered] = useState(() => initialArticle(slug));
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetchBlogs().then((all) => active && setPosts(all));
    return () => {
      active = false;
    };
  }, []);

  // Fresh data wins; the build-time copy shows the article instantly meanwhile.
  const post = posts?.find((p) => p.slug === slug) ?? (prerendered && prerendered.post.slug === slug ? prerendered.post : undefined);
  const related = useMemo(() => {
    if (posts) return posts.filter((p) => p.slug !== slug).slice(0, 3);
    return prerendered?.related ?? [];
  }, [posts, prerendered, slug]);
  const notFound = !post && posts !== null;

  useSeo(post ? articleMeta(post) : notFound ? notFoundMeta(blogPath(slug)) : null);

  useEffect(() => {
    if (post) trackEvent('blog_article_view', { article_slug: post.slug, article_title: post.title, article_category: post.category });
    // Once per article, not on every refresh of the post data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.slug]);

  // "Read" = the reader scrolled to the end of the article.
  useEffect(() => {
    const el = endRef.current;
    if (!el || !post) return;
    const onScroll = () => {
      if (el.getBoundingClientRect().top > window.innerHeight) return;
      trackEvent('blog_read', { article_slug: post.slug, article_title: post.title, article_category: post.category });
      window.removeEventListener('scroll', onScroll);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.slug]);

  if (!post) {
    return (
      <main className="min-h-screen bg-paper pt-[72px]">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-24 text-center">
          {notFound ? (
            <>
              <h1 className="font-display text-4xl text-ink">Article not found</h1>
              <p className="mt-4 text-ink-soft">It may have been renamed or removed.</p>
              <Link to={blogPath()} className="btn-primary mt-8 inline-flex">
                Browse all articles <ArrowUpRight className="arrow w-4 h-4" />
              </Link>
            </>
          ) : (
            <p className="text-ink-soft">Loading article…</p>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="bg-paper pt-[72px]">
      <article className="max-w-3xl mx-auto px-5 sm:px-8 pt-10 pb-16 lg:pt-14">
        <nav aria-label="Breadcrumb" className="text-sm text-ink-soft flex items-center gap-2">
          <Link to="/" className="hover:text-ink">Home</Link>
          <span aria-hidden>/</span>
          <Link to={blogPath()} className="hover:text-ink">Blog</Link>
        </nav>

        <span className={`mt-8 inline-block px-3 py-1 rounded-full text-xs font-semibold ${categoryColors[post.category] || 'bg-gray-100 text-gray-700'}`}>
          {post.category || 'Article'}
        </span>
        <h1 className="font-display text-ink mt-4 text-[34px] sm:text-[46px] leading-[1.08] tracking-[-0.02em]">{post.title}</h1>
        <p className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-soft">
          {post.date && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4" /> {post.date}
            </span>
          )}
          {post.readTime && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4" /> {post.readTime}
            </span>
          )}
          <span>By Nisha Sharma</span>
        </p>

        <div className="prose mt-10 text-[17px] leading-relaxed text-ink-soft max-w-none" dangerouslySetInnerHTML={{ __html: post.content }} />
        <div ref={endRef} />

        <aside className="mt-14 rounded-3xl bg-ink text-paper p-7 sm:p-9">
          <p className="font-display text-2xl sm:text-3xl leading-tight">Need help with this?</p>
          <p className="mt-3 text-paper/70">Get a clear answer and a fixed quote for your ITR, GST or compliance work, with a reply within 24 hours.</p>
          <Link to="/#contact" data-track="book_consultation_click" data-track-location="article" className="btn-primary mt-6 inline-flex !bg-paper !text-ink">
            Book a consultation <ArrowUpRight className="arrow w-4 h-4" />
          </Link>
        </aside>
      </article>

      {related.length > 0 && (
        <section aria-label="More articles" className="border-t border-line bg-sand/60">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14">
            <div className="flex items-center justify-between gap-4 mb-8">
              <h2 className="font-display text-2xl text-ink">More articles</h2>
              <Link to={blogPath()} className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
                <ArrowLeft className="w-4 h-4" /> All articles
              </Link>
            </div>
            <ul className="grid gap-5 md:grid-cols-3">
              {related.map((p) => (
                <li key={p.slug}>
                  <Link to={blogPath(p.slug)} className="lift group h-full flex flex-col rounded-2xl bg-white border border-line p-6 hover:border-ink/25">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">{p.category}</span>
                    <span className="mt-3 font-display text-lg leading-snug text-ink group-hover:text-accent transition-colors line-clamp-3">{p.title}</span>
                    <span className="mt-auto pt-4 text-xs text-ink-soft">{p.readTime}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </main>
  );
};

export default BlogArticle;
