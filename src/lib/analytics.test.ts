import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Analytics = typeof import('./analytics');

async function loadAnalytics(id = 'G-TEST1234', prod = true): Promise<Analytics> {
  vi.stubEnv('VITE_GA_MEASUREMENT_ID', id);
  vi.stubEnv('PROD', prod);
  vi.resetModules();
  return import('./analytics');
}

const gaScripts = () => document.head.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]');
const sentEvents = () => (window.dataLayer ?? []).map((args) => Array.from(args as ArrayLike<unknown>)).filter((a) => a[0] === 'event');

beforeEach(() => {
  document.head.innerHTML = '';
  delete window.dataLayer;
  delete window.gtag;
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('analytics gating', () => {
  it('does nothing without a measurement ID, outside production, or before consent', async () => {
    let a = await loadAnalytics('');
    expect(a.shouldAskConsent('/')).toBe(false);

    a = await loadAnalytics('G-TEST1234', false);
    expect(a.analyticsConfigured()).toBe(false);

    a = await loadAnalytics();
    expect(a.shouldAskConsent('/')).toBe(true);
    a.trackPageView('/');
    a.trackEvent('email_click');
    expect(gaScripts()).toHaveLength(0);
  });

  it('loads GA and sends page views and events after consent', async () => {
    const a = await loadAnalytics();
    a.setConsent('granted');
    expect(gaScripts()).toHaveLength(1);
    a.trackPageView('/blog/', 'Blog');
    a.trackEvent('blog_filter', { category: 'GST' });
    expect(sentEvents()).toEqual([
      ['event', 'page_view', expect.objectContaining({ page_path: '/', page_location: 'http://localhost:3000/' })],
      ['event', 'page_view', expect.objectContaining({ page_path: '/blog/', page_title: 'Blog' })],
      ['event', 'blog_filter', { category: 'GST' }],
    ]);
  });

  it('never tracks admin pages, declined visitors or opted-out browsers', async () => {
    let a = await loadAnalytics();
    a.setConsent('granted');
    a.trackPageView('/meadminblogs');
    expect(sentEvents().some((e) => (e[2] as { page_path?: string }).page_path === '/meadminblogs')).toBe(false);
    expect(a.shouldAskConsent('/meadminblogs')).toBe(false);

    localStorage.clear();
    document.head.innerHTML = '';
    a = await loadAnalytics();
    a.setConsent('denied');
    a.trackPageView('/');
    expect(gaScripts()).toHaveLength(0);

    localStorage.clear();
    a = await loadAnalytics();
    a.setConsent('granted');
    document.head.innerHTML = '';
    delete window.dataLayer;
    a = await loadAnalytics();
    a.optOutOfAnalytics();
    a.trackEvent('email_click');
    expect(gaScripts()).toHaveLength(0);
    expect((window as unknown as Record<string, unknown>)['ga-disable-G-TEST1234']).toBe(true);
  });

  it('?analytics=off opts this browser out', async () => {
    window.history.replaceState(null, '', '/?analytics=off');
    const a = await loadAnalytics();
    a.initAnalytics();
    expect(a.isOptedOut()).toBe(true);
    expect(a.shouldAskConsent('/')).toBe(false);
  });
});

describe('describeClick', () => {
  it('maps tracked buttons, email links and social links to events', async () => {
    const { describeClick } = await loadAnalytics();
    document.body.innerHTML = `
      <header><button data-track="book_consultation_click" data-track-location="hero"><span id="inner">Book</span></button></header>
      <section id="contact"><a id="mail" href="mailto:a@b.c">mail</a></section>
      <footer><a id="li" href="https://www.linkedin.com/in/x/">in</a><a id="other" href="https://example.com">x</a></footer>`;
    const q = (id: string) => document.getElementById(id);
    expect(describeClick(q('inner'))).toEqual({ name: 'book_consultation_click', params: { link_location: 'hero' } });
    expect(describeClick(q('mail'))).toEqual({ name: 'email_click', params: { link_location: 'contact' } });
    expect(describeClick(q('li'))).toEqual({ name: 'social_click', params: { network: 'LinkedIn', link_location: 'footer' } });
    expect(describeClick(q('other'))).toBeNull();
  });
});
