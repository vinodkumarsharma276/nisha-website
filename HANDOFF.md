# Chat Handoff: Nisha Website Development

**Date**: July 2026 (session context)  
**Branch**: `feature/improve-ui` (from initial git status)  
**Project**: Professional portfolio website for Nisha (CA aspirant / accounting specialist)  
**Tech Stack**: Vite + React 19 + TypeScript + Tailwind CSS 4 + React Router DOM + Supabase + TipTap (rich text) + Lucide icons

---

## Session Goals & Outcomes

The conversation started with project familiarization (re-reading files) and evolved into significant feature and UX work:

1. **UI/Design Overhaul** (initial major task)
   - Researched best practices from professional portfolio and financial advisor sites (Awwwards, Pilot, Stash Wealth, Liebert & Associates, etc.).
   - Added/Improved sections: Hero with photo + service icons, "How I Work" process, Testimonials, Selected Client Work (Projects), Footer.
   - Header updates: Prominent "Book Consultation" CTA, animated nav tabs (hover/click/active states).
   - Overall polish: Better spacing, card hovers, responsiveness.

2. **Color Scheme Refresh**
   - Original bright/high-contrast scheme (#1e3a5f navy + #c8a951 gold, stark #f8fafc backgrounds) felt too bright.
   - Updated to calmer, professional, eye-friendly palette:
     - Primary dark: `#0f172a` (deeper navy)
     - Accent: `#0e7490` (calm teal – replaces gold)
     - Softer backgrounds: `#f1f5f9`, `#e0e7ff` tints
     - Updated focus rings, nav underlines, scrollbars, icon hovers, etc.
   - Kept professional trust/serious tone suitable for CA services.

3. **Blog as First-Class Feature (Dedicated Route + Backend)**
   - User wanted Blog tab to open a **real separate page** (not just scroll to inline section).
   - Added **React Router** (`react-router-dom` + `HashRouter` for GitHub Pages compatibility).
   - New routes:
     - `/blog` → Dedicated `BlogList` page (full list of cards + modal for full article).
     - `/meadminblogs` → Admin form (see below).
   - Blog data strategy (cheapest/lightweight for ~365 writes/year + ~1000 reads/day):
     - Primary: **Supabase** (free tier Postgres – recommended).
     - Fallbacks: `localStorage` ("demo mode") + static seed data (`src/data/blogs.ts`).
     - Smart merge in `BlogList`: static + demo + DB, dedup by title, sort by `created_at` desc (newest first).
   - Table schema documented in `src/lib/supabase.ts`.
   - `.env.example` provided; falls back gracefully if no keys.

4. **Admin Interface for Adding Blogs**
   - Protected route `/meadminblogs`.
   - **Auth**: Username/password + simulated JWT tokens (stored in localStorage). Hardcoded defaults: `admin` / `admin123` (change in code!).
   - **Rich Text Editor**: TipTap (`@tiptap/react` + StarterKit + Link).
     - Toolbar: Bold, Italic, H2/H3, Bullet/Numbered lists, Horizontal rule, Add/Remove Link.
     - Content stored as HTML.
   - **Two-column layout**: Form (left) + Live Preview (right) that updates as you type (matches public blog styling).
   - Insert logic: Supabase if client available, else localStorage `added_blogs`.
   - Auto-navigates to `/blog` after successful add (with short delay).
   - "View Blogs" link removed per request (only Logout remains).

5. **Blog Visibility & Debugging Fixes**
   - User reported added blogs not appearing.
   - Root causes addressed:
     - Ordering fixed to `created_at` (reliable; display `date` strings were problematic).
     - Merge logic improved to always include new blogs at the top.
     - Added **Refresh** button on `/blog`.
     - Debug logging (`[DEBUG] ...`) + visible count in UI for Supabase rows, demo localStorage, final merged list, and titles.
     - Auto-navigate + helpful success links after add.
   - Both Supabase path and pure demo/localStorage path now work reliably.

6. **Other Polish & Cleanup**
   - Removed inline full blog list from homepage (replaced with simple "Insights" teaser linking to `/blog`).
   - Updated old `Blogs.tsx` (teaser) and `BlogList.tsx` modals to render rich HTML content.
   - Color updates applied consistently across all components (Header, Home, Services, Contact, etc.).
   - Nav tab animations (hover underline growth, active state, click scale).
   - General responsiveness and accessibility tweaks (focus states, etc.).
   - `public/404.html` for GitHub Pages SPA routing support.
   - Build/deploy scripts remain (GH Pages + Azure).

---

## Blog Editor (Dec 2026 update)

The admin add/edit form (`/meadminblogs`) is now a full-screen writing mode (`src/components/admin/BlogEditor.tsx`), designed for articles drafted in Gemini / Claude / Copilot:

- **Auth**: Supabase email/password (`src/lib/useAdminAuth.ts`); the old hardcoded `admin`/`admin123` login no longer exists.
- **Paste from AI** dialog (`AiImportDialog.tsx`): parses Markdown with optional front matter (`title`, `excerpt`, `category`) or a leading `# Title`; a "Copy prompt" button gives an AI prompt that produces this format. It also has an **Upload .md file** button and accepts a dropped `.md` file.
- **Markdown file upload**: the top-bar **Upload .md** button (or dropping a `.md` / `.markdown` / `.txt` file anywhere on the editor, max 1 MB) loads the file, fills title / summary / category from its front matter and switches to the **Preview** tab; "Start formatting" returns to Write. If the article already has content, the button opens the dialog pre-filled (Replace / Insert) and a drop inserts at the drop point. Extra syntax: `==highlight==`, `<u>underline</u>`, task lists (`- [x]` → ☑ / ☐). Test file covering every toolbar feature: `docs/samples/blog-rich-text-sample.md`.
- **Editor schema**: TipTap extensions live in `src/components/admin/editorExtensions.ts` (shared by the editor and tests); unsupported HTML (e.g. `<script>`, `<iframe>`) is dropped when content loads.
- **Direct paste**: Markdown copied as plain text (Claude/Copilot copy buttons, VS Code) is converted to rich text; pasted HTML is normalised (H1→H2, Google Docs bold wrapper removed). Logic lives in `src/lib/blogContent.ts`.
- **AI chat detection**: flags lines like "Sure! Here is…" / "Let me know if…" near the start/end with a one-click remove.
- **Toolbar** (`EditorToolbar.tsx`): undo/redo, H2–H4, bold/italic/underline/strike/highlight/code, lists, quote, code block, divider, link, image URL, tables (row/column controls).
- Read time is calculated from word count; summary auto-generates from the first paragraph if left empty; drafts autosave to `localStorage` (`nisha-blog-draft:<id|new>`) with a restore banner.
- Shared article typography is the `.prose` block in `src/index.css` (editor, preview and public `/blog` modal all use it). The site footer is hidden on `/meadmin*` routes.
- **Tests**: Vitest + jsdom + React Testing Library (`npm test`, or `npm run test:watch`). Tests sit next to the code (`*.test.ts(x)`); setup and jsdom layout stubs for ProseMirror are in `src/test/setup.ts`.

---

## SEO & Google Analytics (Dec 2026 update)

**Clean URLs.** The site now uses `BrowserRouter` with real paths (`/blog/`, `/blog/<slug>/`) instead of hash URLs, so Google can index every article. Old links such as `/#/blog` or `/#/meadminblogs` are converted to the real path in `src/main.tsx` (`src/lib/legacyUrl.ts`). In-page anchors like `/#contact` work from any page.

**One page per article.** `/blog/:slug` (`src/components/BlogArticle.tsx`) replaces the old modal. Slugs come from the title (`src/lib/blogPosts.ts`, no database column), so **renaming an article changes its URL**. Unknown slugs show a noindex "Article not found" page.

**Pre-rendered HTML.** After `vite build`, the plugin `scripts/prerender.ts` reads articles from Supabase (anon key, read-only) and writes `dist/index.html`, `dist/blog/index.html`, `dist/blog/<slug>/index.html` and noindex copies of the admin pages, plus `dist/sitemap.xml`. Each page has its own title, description, canonical URL, Open Graph / Twitter tags and JSON-LD, so WhatsApp, LinkedIn and X previews are correct. Article pages also contain the article text and an embedded JSON copy (`#prerender-data`) that React uses for an instant first paint. In CI (`CI` set) the build fails if Supabase can't be read, so a broken fetch never deploys a site without articles.

**Head tags at runtime.** `useSeo()` (`src/lib/seo.ts`) swaps the `data-seo` tags between `<!--seo:start-->` and `<!--seo:end-->` in `index.html`. All tag and JSON-LD builders are pure functions in `src/lib/seoMeta.ts` (shared with the build step). Business facts (services, prices, FAQ, address, hours, socials) live in `src/data/site.ts`, which also drives the Services and FAQ sections. Wording is "Tax & GST consultant"; don't use "Chartered Accountant".

**Structured data.** The home page has `AccountingService`/`ProfessionalService` (Mayur Vihar Phase-3, Delhi, hours, services and starting prices), `Person`, `WebSite` and `FAQPage`. `/blog/` has `Blog` and `BreadcrumbList`. Each article has `BlogPosting` and `BreadcrumbList`.

**New articles.** Publishing, editing or deleting an article or deadline in the admin triggers a rebuild (see "Static delivery" below); the site also rebuilds **daily at 07:00 IST**, and Actions → Deploy to GitHub Pages has a **Run workflow** button. Until the rebuild finishes, a new article still opens: GitHub Pages serves `public/404.html`, which hands the path to the app, and the app looks the article up among the 5 newest rows in Supabase.

### Static delivery (Dec 2026 update)

Readers are served entirely by GitHub Pages; Supabase handles the admin, contact form submissions, and articles newer than the last build.

```mermaid
flowchart TD
    A[Visitor] --> B[GitHub Pages]
    B --> C[Homepage + /data/home.json]
    B --> D[Blog list pages + /data/blogs/page-n.json]
    B --> E[Article pages + /data/blogs/post/slug.json]
    B --> F[Contact form]
    F --> G[(Supabase)]
    H[Admin dashboard] --> G
    G -->|trigger on blogs / compliance_deadlines| I[GitHub Actions build]
    I --> B
```

- **Data files** (`src/lib/siteData.ts`, written by `scripts/prerender.ts`; served by the dev server too):
  - `/data/home.json`: 3 latest article summaries and the curated deadlines from the build date on. The page picks the next 5 by today's date and tops up with standard dates (`pickUpcomingDeadlines`).
  - `/data/blogs/page-<n>.json` and `/data/blogs/topic/<topic>/page-<n>.json`: 9 summaries per page, without article text, plus the topic list.
  - `/data/blogs/post/<slug>.json`: one full article and 3 related summaries.
- **Embedded copies.** Pre-rendered pages embed their data (`#prerender-data`, tagged by `kind`), so the first view of a page makes no data request at all. The browser loader is `src/lib/blogs.ts`.
- **Paginated, crawlable list URLs**: `/blog/`, `/blog/page/<n>/`, `/blog/topic/<topic>/` and `/blog/topic/<topic>/page/<n>/`. Topic pages are in the sitemap.
- **Rebuild trigger** (`supabase/site-rebuild-trigger.sql`): a statement-level trigger on `blogs` and `compliance_deadlines` calls GitHub's workflow-dispatch API through `pg_net`. It uses a fine-grained token (this repo only, Actions: read and write) stored in Supabase Vault as `github_site_rebuild_token`; without the secret it does nothing. GitHub Pages caches files for 10 minutes, so changes show within about 5–10 minutes.

### Contact form

Submissions are saved to `contact_messages` and shown at `/meadminmessages`. Nisha also gets an email for each one:

- **Path:** the trigger `on_contact_message_created` (`supabase/contact-notify-trigger.sql`) calls the Edge Function `notify-contact` (`supabase/functions/notify-contact/index.ts`), which sends the email through Resend.
- **Email:** from `Nisha Website <noreply@canishasharma.com>` (domain verified in Resend) to `nishashrm75@gmail.com`. The reply-to is the visitor, so **Reply** in Gmail answers them directly. The subject is "New enquiry from <name>: <subject>".
- **Accounts:** the Resend account belongs to nishashrm75@gmail.com (Google sign-in) and is on the free tier: 3,000 emails a month, 100 a day.
- **Secrets:** the function needs `WEBHOOK_SECRET` (matching Vault `contact_webhook_secret`), `RESEND_API_KEY`, `CONTACT_FROM` and `CONTACT_TO`.
- **Editing the function:** edit it in the Supabase dashboard (Edge Functions → notify-contact → Code → Deploy updates), then copy the change into this repo file.

**Static files.** `public/robots.txt` (allows everything, points to the sitemap; admin URLs are deliberately not listed), `favicon.svg` / `favicon.ico`, `apple-touch-icon.png`, `icon-192.png` / `icon-512.png`, `site.webmanifest` and `og-image.png` (1200×630 share card).

### Google Analytics 4 (`src/lib/analytics.ts`)

- Property: account "Nisha Sharma" → property "canishasharma.com" (owner nishashrm75@gmail.com), Measurement ID `G-8ZC7JJKVSX`. Enhanced measurement's "page changes based on browser history" is off because the app sends its own `page_view` per route (leaving it on would double-count).
- Runs only in production builds when `VITE_GA_MEASUREMENT_ID` is a valid `G-…` ID. In GitHub Actions this is the **repository variable** (not a secret, since the ID is public): `gh variable set VITE_GA_MEASUREMENT_ID --body G-XXXXXXXXXX`, then re-run the deploy workflow.
- Consent first: `ConsentBanner` asks Accept/Decline, and gtag.js loads only after Accept (ads signals always denied). The footer's **Cookie settings** link reopens the banner. Choices are stored in `localStorage` (`nisha-analytics-consent`).
- Admin pages are never tracked. Logging into any admin page sets `nisha-analytics-optout` so that browser (Nisha's own) is excluded. `?analytics=off` / `?analytics=on` toggle this on any device.
- Events: `page_view` (each route change, sent by `AnalyticsTracker`), `generate_lead` (contact form sent, with topic), `book_consultation_click` (`link_location`: header / mobile_menu / hero / article), `email_click`, `social_click` (`network`), `blog_article_view`, `blog_read` (scrolled to the end), `blog_filter` (`category`). Clicks are tracked by one delegated listener: add `data-track="event_name"` (and optional `data-track-location`) to any element.
- In GA4, mark `generate_lead` (and optionally `book_consultation_click`) as **key events** to see conversions.

### Google Search Console

- URL-prefix property `https://canishasharma.com/` owned by nishashrm75@gmail.com, verified with the file `public/googlea23f9b2a86436373.html`. **Don't delete or rename that file**, or the site loses verification.
- Sitemap submitted: `https://canishasharma.com/sitemap.xml`. Search data (queries, clicks, positions) appears under Performance after a few days.
- Optional: link it to GA4 (GA4 Admin → Product links → Search Console links).

---

## Current Routes

- `/` – Main portfolio (Home, Services, Process, Projects, Testimonials, Experience, Contact + teaser)
- `/blog/` – Blog listing, 9 per page (`/blog/page/<n>/`), by topic (`/blog/topic/<topic>/`). Pre-rendered; reads static data files.
- `/blog/<slug>/` – Article page (pre-rendered at build time).
- `/meadminblogs`, `/meadminmessages`, `/meadmindeadlines` – Admin (noindex, never tracked).

---

## Key Files & Architecture

- **Routing**: `src/main.tsx` (BrowserRouter + legacy `/#/` redirect), `src/App.tsx` (Routes + MainContent + teaser)
- **Blog Data**:
  - `src/lib/supabase.ts` (client + table schema + interface)
  - `src/data/blogs.ts` (static seed + docs on storage options)
  - `src/components/BlogList.tsx` (fetch, merge, render list + modal)
- **Admin**:
  - `src/components/AdminBlogForm.tsx` (auth, TipTap editor, two-col preview, insert logic)
- **UI Components**: Updated Header, Home, Services, etc. for colors/animations.
- **Styling**: `src/index.css` (customs for nav, focus, rich text `.ProseMirror`/`.prose`, scrollbars)
- **Config**: `vite.config.ts` (base paths for deploys), `tailwind.config.js`

**Data Flow for Blogs**:
- Admin form → Supabase `blogs` table (preferred) **or** `localStorage.added_blogs` (demo)
- `/blog` → Queries Supabase (if client) → merges with local demo + static seed → sorts by `created_at` → renders
- Content = HTML (from TipTap) for rich formatting

---

## Setup & Running

```bash
npm install
# Copy and fill Supabase keys (required for real persistence)
cp .env.example .env
# Edit .env with your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

**Supabase Setup** (see `src/lib/supabase.ts` for full SQL):
- Create free project.
- Run the `CREATE TABLE` + RLS `SELECT` policy.
- For writing from admin form: Add an INSERT policy (or use Dashboard / service key carefully).
- Table columns must match (note the quoted `"readTime"`).

**Demo Mode** (no Supabase keys):
- Adding works via localStorage.
- List merges demo + static (original 3 seed blogs).
- Refresh button or hard reload shows changes.

**Builds**:
- `npm run build:gh` / `npm run deploy` (GitHub Pages – uses hash routing).
- `npm run build:azure`.

**Admin Credentials** (demo only – change in `AdminBlogForm.tsx`):
- Username: `admin`
- Password: `admin123`

---

## Known Limitations & Gotchas

- **Auth is simulated** (client-side JWT). Not production secure. For real use, integrate Supabase Auth.
- **Rich text** stored as HTML. Preview and public views use `dangerouslySetInnerHTML` (admin-controlled content).
- **Visibility after add**: Auto-navigates + merge logic + `created_at` sort should surface new blogs. Use "Refresh" on `/blog` if needed. Hard refresh helps with localStorage.
- **No images** in rich text yet (extension installed but not wired with upload).
- **Column casing**: `readTime` is quoted in SQL; mapping code handles `readTime` / `read_time`.
- **Static seed**: Original 3 blogs in `src/data/blogs.ts`. Merged in list.
- **GH Pages routing**: Pre-rendered `<route>/index.html` files, with `public/404.html` as the fallback for articles published since the last build (see SEO section).
- **Debugging**: Console `[DEBUG]` logs + on-page count on `/blog` are very helpful.

---

## Recommended Next Steps / Polish

- Add Supabase Auth + proper RLS for secure admin writes.
- Image support in TipTap + Supabase Storage.
- Full blog detail pages (e.g. `/blog/:slug`) instead of modal.
- Pagination / search / categories on `/blog`.
- Edit/delete in admin.
- Make home teaser dynamic (fetch latest from DB).
- Darker/softer variants or theme toggle if desired.
- Real JWT signing or move auth server-side.
- Tests (especially around merge logic and editor).
- Update old screenshots in root (they show previous bright UI versions).
- Consider moving admin behind a real auth wall or separate deploy.

---

## How to Verify Recent Work

1. `npm run dev`
2. Visit `/meadminblogs` → log in → add a blog with rich formatting (use toolbar + preview).
3. Should auto-navigate to `/blog`.
4. New blog should appear near top of the grid.
5. Click card → modal shows formatted content.
6. Open console on `/blog` to see DB/demo counts.
7. Refresh button should re-pull latest.

---

This handoff captures the major evolution from a simple static SPA to a routed site with dynamic backend blogs, rich text admin, improved UX, and calmer professional styling.

If you have questions about any specific change or need to pick up from a particular file, the debug logs and comments in the code should help.

Good luck with the site!