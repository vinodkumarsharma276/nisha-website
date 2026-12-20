/**
 * Supabase table holding Nisha's curated compliance deadlines (edited at /meadmindeadlines).
 * The public home page doesn't query it: the build copies the upcoming rows into
 * /data/home.json (see lib/siteData.ts and scripts/prerender.ts).
 */
export const DEADLINES_TABLE = 'compliance_deadlines';
