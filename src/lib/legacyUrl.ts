/**
 * The site used hash URLs (`/#/blog`) until it moved to real paths for SEO. Old links
 * and bookmarks still work: `/#/blog` → `/blog`. Normal in-page anchors (`/#contact`) are left alone.
 */
export function legacyHashToPath(hash: string, search = ''): string | null {
  if (!hash.startsWith('#/')) return null;
  const route = hash.slice(1);
  if (route.includes('?') || !search) return route;
  return `${route}${search}`;
}
