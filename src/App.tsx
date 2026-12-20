import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Home from './components/Home';
import Services from './components/Services';
import Process from './components/Process';
import Highlights from './components/Highlights';
import Deadlines from './components/Deadlines';
import FAQ from './components/FAQ';
import Testimonials from './components/Testimonials';
import Experience from './components/Experience';
import Contact from './components/Contact';
import Footer from './components/Footer';
import BlogTeaser from './components/BlogTeaser';
import BlogList from './components/BlogList';
import BlogArticle from './components/BlogArticle';
import AnalyticsTracker from './components/AnalyticsTracker';
import ConsentBanner from './components/ConsentBanner';
import { useSeo } from './lib/seo';
import { adminMeta, homeMeta } from './lib/seoMeta';
import { isAdminPath } from './lib/analytics';

// Admin routes are code-split so public pages don't ship the rich-text editor.
const AdminBlogForm = lazy(() => import('./components/AdminBlogForm'));
const AdminMessages = lazy(() => import('./components/AdminMessages'));
const AdminDeadlines = lazy(() => import('./components/AdminDeadlines'));

function MainContent() {
  const { hash } = useLocation();
  useSeo(homeMeta());

  // Support links such as /#contact from other pages.
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const scroll = (behavior: ScrollBehavior) => document.getElementById(id)?.scrollIntoView({ behavior });
    const timer = window.setTimeout(() => scroll('smooth'), 100);
    // Sections above load data and grow after the first scroll; keep the target in view
    // while the page settles, unless the visitor starts scrolling themselves.
    let userScrolled = false;
    const stop = () => {
      userScrolled = true;
    };
    const ro = 'ResizeObserver' in window ? new ResizeObserver(() => !userScrolled && scroll('auto')) : null;
    ro?.observe(document.body);
    const settle = window.setTimeout(() => ro?.disconnect(), 3000);
    const events = ['wheel', 'touchstart', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(settle);
      ro?.disconnect();
      events.forEach((e) => window.removeEventListener(e, stop));
    };
  }, [hash]);

  return (
    <main>
      <Home />
      <Highlights />
      <Experience />
      <Services />
      <Process />
      <Deadlines />
      <Testimonials />
      <BlogTeaser />
      <FAQ />
      <Contact />
    </main>
  );
}

function App() {
  // Admin tools are work screens, not marketing pages: no site footer there.
  const { pathname, hash } = useLocation();
  const isAdmin = isAdminPath(pathname);
  // Admin pages must never be indexed.
  useSeo(isAdmin ? adminMeta(pathname) : null);

  // New page (article, next page of the list…) starts at the top; in-page #section links scroll themselves.
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div className="font-sans overflow-x-clip">
      <AnalyticsTracker />
      <Header />
      <Suspense fallback={<div className="min-h-screen" />}>
        <Routes>
          <Route path="/" element={<MainContent />} />
          <Route path="/blog" element={<BlogList />} />
          <Route path="/blog/page/:page" element={<BlogList />} />
          <Route path="/blog/topic/:topic" element={<BlogList />} />
          <Route path="/blog/topic/:topic/page/:page" element={<BlogList />} />
          <Route path="/blog/:slug" element={<BlogArticle />} />
          <Route path="/meadminblogs" element={<AdminBlogForm />} />
          <Route path="/meadminmessages" element={<AdminMessages />} />
          <Route path="/meadmindeadlines" element={<AdminDeadlines />} />
          <Route path="/admin" element={<Navigate to="/meadminblogs" replace />} />
          <Route path="/blogs" element={<Navigate to="/blog" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {!isAdmin && <Footer />}
      <ConsentBanner />
    </div>
  );
}

export default App;
