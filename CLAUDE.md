# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

HOPE (House of Programming Expertise) website for St. Joseph's College of Engineering: plain JavaScript (ES modules, no framework), Vite 8 multi-page build, GSAP for subtle scroll fade-ins, Three.js for the `/companies/` globe, Supabase for data and admin auth.

## Commands
- Node 24 (CI and Vercel use 24.x; `vite.config.js` needs a recent Node). `npm run dev` (port 5173), `npm run build`, `npm run preview`, `npm run lint` (ESLint, `eslint.config.js`). There are no tests or formatter: verify changes with lint, a build, and checking the page in a browser (see `/check-ui`).
- Env: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` (git-ignored; both are public by design; a self-hosted build reads them from `.env.production.local`). Never put a Supabase secret key in client code.
- A project PostToolUse hook (`.claude/hooks/check-syntax.mjs`) syntax-checks every `.js`/`.json` file you edit and blocks with the error if parsing fails.

## Structure that isn't obvious
- Every page is its own HTML entry listed in `vite.config.js` (`home`, `batches`, `batch`, `achievements`, `achievement`, `mentors`, `events`, `companies`, `alumni`, `admin`). Adding a page means touching several files; use `/new-page`.
- The home page (hero, About with live figures, top students, current batches) boots from `src/main.js`; it starts every request at once and the site-media lookup only fills the hero photo. The inner pages (`src/pages/*.js`) all call `initInner()` from `src/pages/inner.js`, which loads the shared styles and sets up the header, drawer and lite toggle. Put cross-page setup there, not in each page script.
- All public reads go through `src/lib/data.js`. Its `run()` returns an empty fallback on any error, and `supabase` is `null` when the env vars are missing, so a page that renders empty with no crash usually means a missing `.env.local` or an RLS denial (check the console). Live figures come from the RPCs `get_hope_stats` and `get_team`, not from client-side counting.
- Design images are named `[data-photo]` slots filled by `src/frames.js`: a photo an admin uploads under Site photos (table `site_media`) wins over the file name listed in `src/photos.js`.
- Two sections are served by one template each: `/batches/<year or slug>/` by `batches/view/index.html` and `/achievements/<category>/` by `achievements/view/index.html`. The route table (`ROUTES` in `vite.config.js`, used for dev and preview) and the `rewrites` in `vercel.json` (production) must be kept in sync. `/batches/<year>/` is the year page (both groups, `?group=`); old slugs like `/batches/elite/` forward to it. The four category pages are built from `src/lib/categories/*.js` and the shared `filterBar()` in `src/lib/achievements.js`; filter state lives in the URL.
- A batch is a passing-out year plus a group (`batches.year`, `batches.track` = `elite` or `batch-2`, unique together). The year in training is computed from today's date by `currentPassingYear()` in `src/lib/data.js` (from July it is next calendar year); never hard-code a year.
- Achievements (`achievements`, `achievement_members`; categories `competitive-programming` and `hackathon`) and the student ratings (`codeforces_rating`, `codechef_rating`, `leetcode_rating`) are read in `src/lib/data.js` and edited in `src/admin/achievements.js` and `src/admin/students.js`.
- The head, header (with the mobile drawer `#menu`) and footer are shared partials in `partials/`, injected into every public page by the `hope-partials` plugin (`vite-plugins/partials.js`). Edit the partial once; the plugin also marks `aria-current="page"` from the page key.
- `/hope-hq/` is the unlisted admin area (also opened by clicking the home-page footer logo 5 times within 3 s; `noindex` via `vercel.json`). Admin DOM is built with `h()` from `src/admin/ui.js`; simple tables use the `crudView(cfg)` pattern in `src/admin/crud.js`.
- Students link to companies by name string (`companyKey()` in `src/lib/data.js`), not by foreign key.
- Admin tabs: events, students, projects, achievements, companies, batches, mentors, site photos, admins, sample data. `src/admin/sample.js` deletes sample rows in order (achievements, projects, students, events, mentors, companies, batches last).
- Admin invites and removals go through the Edge Function `supabase/functions/manage-admins/` (Deno; ESLint ignores it).

## Data and security (Supabase project `lnzpkbazdutogwwhasix`)
- Access is enforced by RLS, not the UI. Public tables use "read published" + "admins manage via `private.is_admin()`". Private student details (roll no, email, phone, notes) live in `student_private` and must never reach public pages.
- Mock rows carry `is_sample = true`; new sample data must too, and any new table with sample rows goes in `src/admin/sample.js` (children before the tables they point to; batches last).
- Public pages show only database rows, never hard-coded people or figures. Placeholder photos from `public/photos` are attached in `src/lib/data.js` to `is_sample` rows only, so real records never show a stock image.
- Schema changes are applied through the Supabase MCP tools and then saved as a timestamped file in `supabase/migrations/`. Use `/db-change`.

## Design rules
- LeetCode colour theme, light and dark. Tokens live in `src/styles/tokens.css`: the only hue is the orange accent `#FFA116`, plus black/white neutrals and one error colour. Don't add hues, and give every token a value in both themes (`:root` and `:root[data-theme='dark']`). Text in the accent colour uses `--accent-ink` (darker orange in light mode); text on an orange fill uses `--on-accent` (dark, never white). The theme is set before paint in `partials/head.html` and switched by the header button in `src/modules/chrome.js`, which fires a `hope-theme` event (the globe recolours on it). The admin area always uses the light theme. The "Admin compatibility" aliases in tokens.css are for the admin only.
- Source Serif 4 for headings and the wordmark, Source Sans 3 for everything else, self-hosted in `public/fonts/` (no monospace, no Google Fonts). Sentence case.
- No gradients, glows, backdrop blur, text shadows or gradient text. Photos in full colour. Neutral shadow only on the drawer and dialogs.
- Motion is limited to subtle scroll fade-ins via `src/modules/reveal.js`. No Lenis, intro, pinned scenes or tilt.
- Every page must work in both themes, in lite mode and at 375px wide with no sideways scroll. `html.lite` is set before paint by the inline script in `partials/head.html` (it reads `localStorage['hope-lite']` and falls back to `prefers-reduced-motion`). In lite mode there are no fade-ins or transitions.
- No "apply", "join" or "become a mentor" actions anywhere: the college selects batches and assigns mentors.
- Don't put CSS transitions on properties GSAP also animates on the same element (opacity, transform of `reveal` targets); put hover effects on an inner wrapper.

## Git and deploys
- Branches: `main` is meant to be production, but no deploy is set up for it yet. `development` deploys to the public dev site (hope-dev-beta.vercel.app) via `.github/workflows/deploy-dev.yml`. That build takes its env vars from the Vercel `hope-dev` project's production environment, not from `.env.local`. Vercel git deploys are disabled (`git.deploymentEnabled: false`).
- Never push to `main`. Commit only when asked, and always ask before pushing to `development`.
- Commit messages use conventional commits (`feat:`, `fix:`, `refactor:`, `docs:`).
