import { useEffect } from 'react';
import { PRERENDER_DATA_ID, renderSeoTags, type PageMeta } from './seoMeta';

/** Replaces the managed (`data-seo`) head tags with tags for `meta`. */
export function applySeo(meta: PageMeta) {
  const head = document.head;
  head.querySelectorAll('[data-seo]').forEach((el) => el.remove());
  const end = Array.from(head.childNodes).find((n) => n.nodeType === Node.COMMENT_NODE && n.nodeValue === 'seo:end');
  const template = document.createElement('template');
  template.innerHTML = renderSeoTags(meta);
  head.insertBefore(template.content, end ?? null);
}

/** Sets the page's title, description, canonical URL, social tags and structured data. */
export function useSeo(meta: PageMeta | null) {
  const key = meta ? JSON.stringify(meta) : '';
  useEffect(() => {
    if (key) applySeo(JSON.parse(key) as PageMeta);
  }, [key]);
}

/** Data the build step embedded in this page (see scripts/prerender.ts), if any. */
export function readPrerenderData<T>(): T | null {
  const el = document.getElementById(PRERENDER_DATA_ID);
  if (!el?.textContent) return null;
  try {
    return JSON.parse(el.textContent) as T;
  } catch {
    return null;
  }
}
