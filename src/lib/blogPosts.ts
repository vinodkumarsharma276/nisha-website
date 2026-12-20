/**
 * Pure blog helpers shared by the app and the build-time pre-renderer (no DOM, no env).
 */

export interface Blog {
  id?: number;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  readTime: string;
  category: string;
  views: string;
  created_at?: string;
}

export type BlogPost = Blog & { slug: string };

const MAX_SLUG_LENGTH = 80;

/** "GST Updates 2024: What's new?" → "gst-updates-2024-whats-new" */
export function slugify(title: string): string {
  const base = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base.length <= MAX_SLUG_LENGTH) return base;
  const cut = base.slice(0, MAX_SLUG_LENGTH);
  const lastDash = cut.lastIndexOf('-');
  return (lastDash > 20 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, '');
}

/** Gives every blog a unique, URL-safe slug. Order matters: earlier entries keep the plain slug. */
export function withSlugs(blogs: Blog[]): BlogPost[] {
  const used = new Set<string>();
  return blogs.map((blog, index) => {
    const base = slugify(blog.title) || `article-${blog.id ?? index + 1}`;
    let slug = base;
    if (used.has(slug)) slug = blog.id != null ? `${base}-${blog.id}` : base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
    used.add(slug);
    return { ...blog, slug };
  });
}

/** Dedupe by title (later entries win), sort newest-first by created_at, then assign slugs. */
export function mergeBlogs(list: Blog[]): BlogPost[] {
  const map = new Map<string, Blog>();
  for (const b of list) {
    map.set(b.title, {
      ...b,
      readTime: b.readTime || (b as { read_time?: string }).read_time || '5 min read',
    });
  }
  const sorted = Array.from(map.values()).sort((a, b) => {
    if (a.created_at && b.created_at) return b.created_at.localeCompare(a.created_at);
    if (a.created_at) return -1;
    if (b.created_at) return 1;
    return 0;
  });
  return withSlugs(sorted);
}

/** Canonical paths use a trailing slash because GitHub Pages serves `<path>/index.html`. */
export function blogPath(slug?: string): string {
  return slug ? `/blog/${slug}/` : '/blog/';
}

/** ISO date (YYYY-MM-DD) for an article: created_at when present, else the display date. */
export function blogDateISO(blog: Pick<Blog, 'created_at' | 'date'>): string | undefined {
  const raw = blog.created_at || blog.date;
  if (!raw) return undefined;
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  // Display dates like "March 15, 2024" parse as local midnight; read local parts so the
  // day doesn't shift when the build machine is ahead of UTC.
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
