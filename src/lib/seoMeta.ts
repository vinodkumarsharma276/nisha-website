/**
 * Search-engine metadata: page titles, descriptions, Open Graph / Twitter tags, JSON-LD
 * structured data, the sitemap and static fallback HTML.
 *
 * Pure string functions only (no DOM, no env): the app uses them at runtime via
 * `src/lib/seo.ts`, and `scripts/prerender.ts` uses them at build time to write
 * one HTML file per route.
 */
import { FAQS, SERVICES, SITE, SOCIAL_LINKS } from '../data/site';
import { blogDateISO, blogPath, type BlogPost } from './blogPosts';
import { blogListPath, type BlogPageData } from './siteData';

type JsonLd = Record<string, unknown>;

export interface PageMeta {
  /** Path starting with "/", e.g. "/blog/gst-basics/". */
  path: string;
  title: string;
  description: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article';
  noindex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  section?: string;
  jsonLd?: JsonLd[];
}

export const SEO_START = '<!--seo:start-->';
export const SEO_END = '<!--seo:end-->';

export const absoluteUrl = (path: string) => new URL(path, SITE.url).toString();

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** JSON that is safe to place inside a <script> element. */
export function jsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Plain-text version of article HTML (for descriptions and word counts). */
export function htmlToPlainText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–—-]+$/, '')}…`;
}

/** Strips active content from article HTML before it is written into a static page. */
export function sanitizeArticleHtml(html: string): string {
  return html
    .replace(/<(script|style|iframe|object|embed|form|template)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|link|meta|base|form|input|button)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src)\s*=\s*("|')\s*(javascript|vbscript|data):[^"']*\2/gi, ' $1="#"');
}

// ---------------------------------------------------------------- tags

export function renderSeoTags(meta: PageMeta): string {
  const url = absoluteUrl(meta.path);
  const image = absoluteUrl(meta.image ?? SITE.ogImage);
  const imageAlt = meta.imageAlt ?? SITE.ogImageAlt;
  const tag = (name: string, attrs: Record<string, string>) =>
    `<${name} data-seo ${Object.entries(attrs)
      .map(([k, v]) => `${k}="${escapeHtml(v)}"`)
      .join(' ')}>`;
  const metaName = (name: string, content: string) => tag('meta', { name, content });
  const metaProp = (property: string, content: string) => tag('meta', { property, content });

  const lines = [
    `<title data-seo>${escapeHtml(meta.title)}</title>`,
    metaName('description', meta.description),
    metaName('robots', meta.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'),
  ];
  if (!meta.noindex) {
    lines.push(
      tag('link', { rel: 'canonical', href: url }),
      metaProp('og:type', meta.type ?? 'website'),
      metaProp('og:site_name', SITE.brand),
      metaProp('og:locale', SITE.locale),
      metaProp('og:title', meta.title),
      metaProp('og:description', meta.description),
      metaProp('og:url', url),
      metaProp('og:image', image),
      metaProp('og:image:alt', imageAlt),
      metaName('twitter:card', 'summary_large_image'),
      metaName('twitter:site', SITE.twitterHandle),
      metaName('twitter:title', meta.title),
      metaName('twitter:description', meta.description),
      metaName('twitter:image', image),
    );
    if (!meta.image) lines.push(metaProp('og:image:width', '1200'), metaProp('og:image:height', '630'));
    if (meta.publishedTime) lines.push(metaProp('article:published_time', meta.publishedTime));
    if (meta.modifiedTime) lines.push(metaProp('article:modified_time', meta.modifiedTime));
    if (meta.section) lines.push(metaProp('article:section', meta.section));
    for (const data of meta.jsonLd ?? []) {
      lines.push(`<script data-seo type="application/ld+json">${jsonForScript(data)}</script>`);
    }
  }
  return lines.join('\n    ');
}

// ---------------------------------------------------------------- structured data

const ids = {
  website: `${SITE.url}/#website`,
  business: `${SITE.url}/#business`,
  person: `${SITE.url}/#nisha`,
};

const sameAs = SOCIAL_LINKS.map((s) => s.href);

function personLd(): JsonLd {
  return {
    '@type': 'Person',
    '@id': ids.person,
    name: SITE.name,
    jobTitle: SITE.jobTitle,
    url: `${SITE.url}/`,
    email: `mailto:${SITE.email}`,
    sameAs,
    worksFor: { '@id': ids.business },
  };
}

function businessLd(): JsonLd {
  return {
    '@type': ['AccountingService', 'ProfessionalService'],
    '@id': ids.business,
    name: SITE.brand,
    description: SITE.description,
    url: `${SITE.url}/`,
    email: SITE.email,
    image: absoluteUrl(SITE.ogImage),
    logo: absoluteUrl('/icon-512.png'),
    priceRange: '₹1,500 – ₹15,000',
    currenciesAccepted: 'INR',
    address: {
      '@type': 'PostalAddress',
      addressLocality: SITE.locality,
      addressRegion: SITE.region,
      addressCountry: SITE.country,
    },
    areaServed: [
      { '@type': 'City', name: 'Delhi' },
      { '@type': 'AdministrativeArea', name: 'Delhi NCR' },
    ],
    openingHoursSpecification: SITE.openingHours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.days,
      opens: h.opens,
      closes: h.closes,
    })),
    founder: { '@id': ids.person },
    sameAs,
    knowsAbout: ['Income tax return filing', 'GST registration', 'GST returns', 'Tax audit', 'Tax planning', 'Company registration', 'LLP registration'],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Tax, GST and compliance services',
      itemListElement: SERVICES.map((s) => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: s.title, description: s.summary, areaServed: 'Delhi' },
        priceSpecification: {
          '@type': 'PriceSpecification',
          price: s.priceValue,
          priceCurrency: 'INR',
          ...(s.priceNote === 'starting' ? { minPrice: s.priceValue } : {}),
        },
      })),
    },
  };
}

function websiteLd(): JsonLd {
  return {
    '@type': 'WebSite',
    '@id': ids.website,
    url: `${SITE.url}/`,
    name: SITE.brand,
    inLanguage: SITE.language,
    publisher: { '@id': ids.business },
  };
}

function breadcrumbLd(items: { name: string; path: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

// ---------------------------------------------------------------- pages

export function homeMeta(): PageMeta {
  return {
    path: '/',
    title: 'Tax & GST Consultant in Mayur Vihar, Delhi | Nisha Sharma',
    description:
      'Tax & GST consultant in Mayur Vihar Phase-3, Delhi. ITR filing from ₹1,500, GST registration & returns, tax audit and company registration — clear pricing, reply within 24 hours.',
    jsonLd: [
      { '@context': 'https://schema.org', '@graph': [websiteLd(), businessLd(), personLd()] },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQS.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  };
}

export interface BlogListing {
  posts: Pick<BlogPost, 'title' | 'slug' | 'date' | 'created_at'>[];
  page?: number;
  topic?: { name: string; slug: string } | null;
}

export function blogIndexMeta({ posts, page = 1, topic = null }: BlogListing): PageMeta {
  const path = blogListPath(page, topic?.slug);
  const pageSuffix = page > 1 ? ` — Page ${page}` : '';
  const title = topic
    ? `${topic.name} Articles${pageSuffix} — Tax & GST Blog | Nisha Sharma`
    : `Tax & GST Blog${pageSuffix} — Practical Guides for Indian Taxpayers | Nisha Sharma`;
  const description = topic
    ? `Plain-English articles on ${topic.name} for individuals and small businesses in India, by tax consultant Nisha Sharma.${page > 1 ? ` Page ${page}.` : ''}`
    : `Plain-English guides on income tax, ITR filing, GST returns, tax planning and compliance for individuals and small businesses in India, by tax consultant Nisha Sharma.${page > 1 ? ` Page ${page}.` : ''}`;
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Blog', path: blogPath() },
    ...(topic ? [{ name: topic.name, path: blogListPath(1, topic.slug) }] : []),
    ...(page > 1 ? [{ name: `Page ${page}`, path }] : []),
  ];
  return {
    path,
    title,
    description,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Blog',
        '@id': `${absoluteUrl(blogPath())}#blog`,
        url: absoluteUrl(path),
        name: 'Blogs by Nisha Sharma',
        inLanguage: SITE.language,
        author: { '@type': 'Person', name: SITE.name, url: `${SITE.url}/` },
        blogPost: posts.slice(0, 50).map((p) => ({
          '@type': 'BlogPosting',
          headline: truncate(p.title, 110),
          url: absoluteUrl(blogPath(p.slug)),
          ...(blogDateISO(p) ? { datePublished: blogDateISO(p) } : {}),
        })),
      },
      breadcrumbLd(crumbs),
    ],
  };
}

export function articleDescription(post: Pick<BlogPost, 'excerpt' | 'content'>): string {
  return truncate(post.excerpt?.trim() || htmlToPlainText(post.content), 160);
}

export function articleMeta(post: BlogPost): PageMeta {
  const path = blogPath(post.slug);
  const description = articleDescription(post);
  const published = blogDateISO(post);
  const text = htmlToPlainText(post.content);
  return {
    path,
    title: post.title.length <= 50 ? `${post.title} | Nisha Sharma` : truncate(post.title, 70),
    description,
    type: 'article',
    publishedTime: published,
    section: post.category || undefined,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: truncate(post.title, 110),
        description,
        url: absoluteUrl(path),
        mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrl(path) },
        image: absoluteUrl(SITE.ogImage),
        ...(published ? { datePublished: published, dateModified: published } : {}),
        ...(post.category ? { articleSection: post.category } : {}),
        inLanguage: SITE.language,
        wordCount: text ? text.split(' ').length : 0,
        author: { '@type': 'Person', name: SITE.name, jobTitle: SITE.jobTitle, url: `${SITE.url}/` },
        publisher: { '@type': 'Organization', name: SITE.brand, url: `${SITE.url}/`, logo: { '@type': 'ImageObject', url: absoluteUrl('/icon-512.png') } },
      },
      breadcrumbLd([
        { name: 'Home', path: '/' },
        { name: 'Blog', path: blogPath() },
        { name: post.title, path },
      ]),
    ],
  };
}

export function notFoundMeta(path: string): PageMeta {
  return { path, title: 'Article not found | Nisha Sharma', description: 'This article could not be found.', noindex: true };
}

export function adminMeta(path: string): PageMeta {
  return { path, title: 'Admin | Nisha Sharma', description: 'Site administration.', noindex: true };
}

// ---------------------------------------------------------------- sitemap & HTML

export interface SitemapEntry {
  path: string;
  lastmod?: string;
}

export function buildSitemap(entries: SitemapEntry[]): string {
  const urls = entries
    .map((e) =>
      [`  <url>`, `    <loc>${escapeHtml(absoluteUrl(e.path))}</loc>`, e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : '', `  </url>`]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Replaces the `<!--seo:start-->…<!--seo:end-->` block of index.html with tags for `meta`. */
export function replaceSeoBlock(html: string, meta: PageMeta): string {
  const start = html.indexOf(SEO_START);
  const end = html.indexOf(SEO_END);
  if (start === -1 || end === -1 || end < start) throw new Error('index.html is missing the <!--seo:start--> / <!--seo:end--> markers');
  return `${html.slice(0, start + SEO_START.length)}\n    ${renderSeoTags(meta)}\n    ${html.slice(end)}`;
}

/** Puts static HTML inside `<div id="root">` (React replaces it when the app starts). */
export function injectRootHtml(html: string, body: string): string {
  const marker = '<div id="root"></div>';
  if (!html.includes(marker)) throw new Error('index.html is missing <div id="root"></div>');
  return html.replace(marker, () => `<div id="root">${body}</div>`);
}

export const PRERENDER_DATA_ID = 'prerender-data';

export function injectPrerenderData(html: string, data: unknown): string {
  return html.replace('</body>', () => `  <script id="${PRERENDER_DATA_ID}" type="application/json">${jsonForScript(data)}</script>\n  </body>`);
}

const header = `<div class="h-[72px]"></div>`;

export function renderArticleBody(post: BlogPost): string {
  const e = escapeHtml;
  return `${header}<main class="bg-paper"><article class="max-w-3xl mx-auto px-5 sm:px-8 pt-10 pb-20 lg:pt-14">
<nav aria-label="Breadcrumb" class="text-sm text-ink-soft"><a href="/">Home</a> / <a href="${blogPath()}">Blog</a></nav>
<p class="eyebrow mt-8">${e(post.category || 'Article')}</p>
<h1 class="font-display text-ink mt-4 text-[34px] sm:text-[46px] leading-[1.08] tracking-[-0.02em]">${e(post.title)}</h1>
<p class="mt-5 text-sm text-ink-soft">${e(post.date || '')}${post.readTime ? ` · ${e(post.readTime)}` : ''} · By ${e(SITE.name)}</p>
<div class="prose mt-10 text-[17px] leading-relaxed text-ink-soft max-w-none">${sanitizeArticleHtml(post.content)}</div>
<p class="mt-14"><a href="/#contact">Book a consultation with ${e(SITE.name)}</a> · <a href="${blogPath()}">More articles</a></p>
</article></main>`;
}

export function renderBlogIndexBody(listing: BlogPageData): string {
  const e = escapeHtml;
  const { posts, page, totalPages, topic, topics } = listing;
  const items = posts
    .map(
      (p) => `<li class="py-5 border-b border-line"><a class="font-display text-xl text-ink" href="${blogPath(p.slug)}">${e(p.title)}</a>
<p class="mt-2 text-ink-soft">${e(p.excerpt || '')}</p></li>`,
    )
    .join('\n');
  const topicLinks = topics
    .map((t) => `<li><a href="${blogListPath(1, t.slug)}">${e(t.name)}</a></li>`)
    .join('');
  const pager = [
    page > 1 ? `<a rel="prev" href="${blogListPath(page - 1, topic?.slug)}">Newer articles</a>` : '',
    page < totalPages ? `<a rel="next" href="${blogListPath(page + 1, topic?.slug)}">Older articles</a>` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return `${header}<main class="bg-paper"><div class="max-w-3xl mx-auto px-5 sm:px-8 py-12">
<nav aria-label="Breadcrumb" class="text-sm text-ink-soft"><a href="/">Home</a>${topic ? ` / <a href="${blogPath()}">Blog</a>` : ''}</nav>
<h1 class="font-display text-ink mt-6 text-4xl">${topic ? `${e(topic.name)} articles` : `Blogs by ${e(SITE.name)}`}${page > 1 ? ` — page ${page}` : ''}</h1>
<p class="mt-4 text-ink-soft">Practical guides on GST, tax planning, compliance, and financial management for Indian businesses and professionals.</p>
${topicLinks ? `<ul class="mt-6 flex flex-wrap gap-4 text-sm">${topicLinks}</ul>` : ''}
<ul class="mt-8">${items}</ul>
${pager ? `<nav aria-label="Pagination" class="mt-8">${pager}</nav>` : ''}
</div></main>`;
}

/** Shown only to visitors and crawlers without JavaScript. */
export function renderHomeNoscript(posts: Pick<BlogPost, 'title' | 'slug'>[]): string {
  const e = escapeHtml;
  return `<noscript><main style="max-width:48rem;margin:0 auto;padding:6rem 1.25rem">
<h1>${e(SITE.name)} — ${e(SITE.jobTitle)} in ${e(SITE.locality)}, ${e(SITE.region)}</h1>
<p>${e(SITE.description)}</p>
<h2>Services</h2><ul>${SERVICES.map((s) => `<li><strong>${e(s.title)}</strong> — ${e(s.summary)} (${e(s.price)} ${e(s.priceNote)})</li>`).join('')}</ul>
<h2>Latest articles</h2><ul>${posts.slice(0, 10).map((p) => `<li><a href="${blogPath(p.slug)}">${e(p.title)}</a></li>`).join('')}</ul>
<h2>Contact</h2><p>Email: <a href="mailto:${SITE.email}">${SITE.email}</a> · ${e(SITE.locality)}, ${e(SITE.region)} · ${e(SITE.hoursText)}</p>
</main></noscript>`;
}
