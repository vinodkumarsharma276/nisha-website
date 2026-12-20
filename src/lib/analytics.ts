/**
 * Google Analytics 4, loaded only when all of these hold:
 *  - it's a production build and VITE_GA_MEASUREMENT_ID is a valid "G-…" ID,
 *  - the visitor accepted the consent banner,
 *  - this browser hasn't opted out (admin logins opt out automatically, or visit `?analytics=off`),
 *  - the current page isn't an admin page.
 */

export const CONSENT_KEY = 'nisha-analytics-consent';
export const OPT_OUT_KEY = 'nisha-analytics-optout';
export const CONSENT_OPEN_EVENT = 'nisha:open-consent';

export type Consent = 'granted' | 'denied' | null;
type Params = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const isAdminPath = (path: string) => path.startsWith('/meadmin') || path === '/admin' || path === '/admin/';

function measurementId(): string {
  const id = String(import.meta.env.VITE_GA_MEASUREMENT_ID ?? '').trim();
  return /^G-[A-Z0-9]{4,}$/i.test(id) ? id : '';
}

export function analyticsConfigured(): boolean {
  return Boolean(import.meta.env.PROD && measurementId());
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked (private mode); analytics simply stays off.
  }
}

export function getConsent(): Consent {
  const value = read(CONSENT_KEY);
  return value === 'granted' || value === 'denied' ? value : null;
}

export const isOptedOut = () => read(OPT_OUT_KEY) === '1';

export function canTrack(path = window.location.pathname): boolean {
  return analyticsConfigured() && getConsent() === 'granted' && !isOptedOut() && !isAdminPath(path);
}

export function shouldAskConsent(path: string): boolean {
  return analyticsConfigured() && getConsent() === null && !isOptedOut() && !isAdminPath(path);
}

let loaded = false;
let lastPageView = '';

function setDisabled(disabled: boolean) {
  const id = measurementId();
  if (id) (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = disabled;
}

function load() {
  if (loaded) return;
  const id = measurementId();
  if (!id) return;
  loaded = true;
  setDisabled(false);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js expects the `arguments` object itself, not an array.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

function deleteGaCookies() {
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim();
    if (!name.startsWith('_ga')) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`;
    }
  }
}

export function trackPageView(path = window.location.pathname + window.location.search, title = document.title) {
  if (!canTrack(path.split('?')[0])) return;
  load();
  if (path === lastPageView) return;
  lastPageView = path;
  window.gtag?.('event', 'page_view', {
    page_location: window.location.origin + path,
    page_path: path,
    page_title: title,
  });
}

export function trackEvent(name: string, params: Params = {}) {
  if (!canTrack()) return;
  load();
  window.gtag?.('event', name, params);
}

export function setConsent(consent: 'granted' | 'denied') {
  write(CONSENT_KEY, consent);
  if (consent === 'granted') {
    if (!isOptedOut()) {
      setDisabled(false);
      window.gtag?.('consent', 'update', { analytics_storage: 'granted' });
    }
    lastPageView = '';
    trackPageView();
    return;
  }
  setDisabled(true);
  window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
  deleteGaCookies();
}

/** Stops analytics in this browser (used for Nisha's own devices). */
export function optOutOfAnalytics() {
  write(OPT_OUT_KEY, '1');
  setDisabled(true);
}

export function openConsentSettings() {
  window.dispatchEvent(new Event(CONSENT_OPEN_EVENT));
}

/** Reads `?analytics=off|on` and loads GA when this visitor has already consented. */
export function initAnalytics() {
  const flag = new URLSearchParams(window.location.search).get('analytics');
  if (flag === 'off') optOutOfAnalytics();
  if (flag === 'on') write(OPT_OUT_KEY, null);
  if (isOptedOut()) setDisabled(true);
  else if (canTrack()) load();
}

const SOCIAL_HOSTS: Record<string, string> = {
  'linkedin.com': 'LinkedIn',
  'x.com': 'X',
  'twitter.com': 'X',
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  'medium.com': 'Medium',
};

export function socialNetwork(href: string): string | null {
  try {
    const host = new URL(href).hostname.replace(/^www\./, '');
    return SOCIAL_HOSTS[host] ?? null;
  } catch {
    return null;
  }
}

function clickLocation(el: Element): string {
  if (el.closest('header')) return 'header';
  if (el.closest('footer')) return 'footer';
  if (el.closest('article')) return 'article';
  return el.closest('section[id]')?.id || 'page';
}

/**
 * Maps a click to an analytics event: elements with `data-track="event_name"` (plus optional
 * `data-track-location`), mailto links and social-profile links.
 */
export function describeClick(target: EventTarget | null): { name: string; params: Params } | null {
  if (!(target instanceof Element)) return null;
  const tracked = target.closest<HTMLElement>('[data-track]');
  if (tracked?.dataset.track) {
    return { name: tracked.dataset.track, params: { link_location: tracked.dataset.trackLocation || clickLocation(tracked) } };
  }
  const link = target.closest('a');
  const href = link?.getAttribute('href');
  if (!link || !href) return null;
  if (href.startsWith('mailto:')) return { name: 'email_click', params: { link_location: clickLocation(link) } };
  const network = socialNetwork(href);
  if (network) return { name: 'social_click', params: { network, link_location: clickLocation(link) } };
  return null;
}
