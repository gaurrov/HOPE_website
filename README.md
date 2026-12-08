# HOPE website

The public website of HOPE, the House of Programming Expertise. Anyone can browse it; nobody signs up or applies.
The college selects each batch (HOPE Elite, HOPE Batch 2, …) and assigns the mentors. Admins keep the site's data up
to date from the admin area: events, students per batch, alumni, top placements, mentors, the team and photos.

Website for HOPE, the House of Programming Expertise. The design rules live in [`reference.md`](reference.md).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # outputs to dist/
```

## Pages

| Address | What it is |
|---|---|
| `/` | Home page (scroll story, events, mentors, company strip) |
| `/batches/` | One large card per batch, each opening that batch's own page |
| `/batches/<slug>/` | One batch's own page, e.g. `/batches/elite/` and `/batches/batch-2/`: live stats, then Students (search, filter, sort, grid or list, profiles), Projects and Placements tabs, and links to the other batches. `?tab=projects&student=<id>` links straight to any view. Every slug is served by `batches/view/index.html` (rewrite in `vercel.json`, and a small plugin in `vite.config.js` for local dev). Old `/batches/?b=<slug>` links forward here |
| `/companies/` | Holographic globe (Three.js) of the companies where students are placed or work. Cities are nodes with data arcs from the lab in Chennai; zooming in or picking a city fans out its companies, and picking a company fans out its students (click one for their profile). The list beside it does the same for keyboard and phone users |
| `/alumni/` | Alumni with the same search, filters and profiles, narrowed by batch |
| `/hope-hq/` | **Admin area.** Not linked anywhere. Also opens by clicking the footer HOPE logo 5 times. Needs an admin login. |

## Data and the admin area (Supabase)

All content (events, batches, students, alumni, mentors, admins, photos) lives in the Supabase project
`lnzpkbazdutogwwhasix`. Admins manage it at `/hope-hq/`:

- **Events**: upcoming and past (decided by the date), with poster, venue and registration link.
- **Students**: public fields (name, photo, batch, company) plus admin-only fields (roll number, email, phone,
  department, year, job role, LinkedIn, notes). Import and export as CSV. Tick "Alumni" to list someone on the Alumni page.
- **Projects**: title, batch, tech, links, screenshot and team members (with a lead).
- **Companies**: name, city (picking a listed city fills in the map position), website, logo. Students join a company by name, so write their company the same way; the tab lists student companies that aren't added yet.
- **Batches**, **Mentors**, **Site photos** (the design photo slots) and **Admins** (invite by email, remove).
- **Sample data**: the mock HOPE Elite and HOPE Batch 2 content is flagged as sample. Delete all of it in one click from
  this tab once real data is in; anything an admin adds is never touched.

The home page "HOPE in numbers" is counted live by `public.get_hope_stats()` from whatever the public can see.

Who can see what is enforced by the database (Row Level Security), not by the website code:

| Data | Public website | Admins |
|---|---|---|
| Events, batches, mentors, companies, site photos | Published rows | Everything, can edit |
| Students | Name, photo, batch, company, package, skills, certifications, projects | Everything, can edit |
| Student private details, admin list | Never | Everything, can edit |

Schema: `supabase/migrations/`. Invite/remove admins: `supabase/functions/manage-admins/` (Edge Function).

### Environment variables

The site needs two values at build time (both are public by design; the database rules protect the data):

```
VITE_SUPABASE_URL=https://lnzpkbazdutogwwhasix.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Locally they live in `.env.local` (git-ignored). On Vercel they are set on the `hope-dev` project.
For the college server, put them in `.env.production.local` before running `npm run build`, then serve `dist/`
with any web server.

## Branches and deploys

| Branch | Purpose | Deploys to |
|---|---|---|
| `development` | Day-to-day work. Every push deploys automatically. | Vercel project `hope-dev` via `.github/workflows/deploy-dev.yml` |
| `main` | Production. Changes arrive only by merging `development`. | Not wired up yet |

The workflow needs three repository secrets (Settings > Secrets and variables > Actions):
`VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_DEV_PROJECT_ID`. Vercel's own Git auto-deploys are
turned off in `vercel.json`, so GitHub Actions is the only thing that deploys.

## Adding photos

Every design image on the home page is a named slot. Until a slot has a file, it shows a tinted frame with
its slot name printed on it, so you can see which slot is which.

1. Put the image in `public/photos/`, for example `public/photos/elite.jpg`.
2. Open `src/photos.js` and add the file name to the slot: `'split-left': 'elite.jpg'`.
3. Save. The dev server reloads.

| Slots | Where they show | Tips |
|---|---|---|
| `gallery-01` | Home hero photo (gallery-02 to 12 are currently unused) | Landscape, about 4:3. Hidden if empty. |
| `track-*` | Cards in "What you'll learn" | Keep the subject in the left half, since text sits bottom-left |
| `split-left`, `split-right` | The two batch panels (HOPE Elite, HOPE Batch 2) | Left has text at the top left; right has text at the bottom right |

The easiest way is **Admin → Site photos**: upload a photo per slot, no code change needed. Files listed in
`src/photos.js` are a fallback. Student, mentor and event photos are uploaded on their own admin screens.

Use JPG or WebP, at least 1600px on the long edge and under 400 KB each.

## Placeholder text to replace

The contact address `hope@yourcollege.edu` is a placeholder: change `CONTACT_EMAIL` in `vite-plugins/partials.js`.

## Structure

```
index.html              home sections, in page order
partials/               shared head, header (with drawer) and footer, injected by vite-plugins/partials.js
src/main.js             home boot: data fetch, render, scroll fade-ins
src/photos.js           photo slot manifest
src/lib/                Supabase client, public data queries, card builders
src/pages/              batches, batch, alumni and companies page scripts
src/admin/              admin area (sign-in, events, students + CSV, batches, mentors, site photos, admins)
batches/ alumni/ companies/ hope-hq/  page HTML for the inner pages and the admin area (batches/view/ is the per-batch page)
supabase/               database migration and Edge Function source
src/frames.js           fills [data-photo] slots (empty site slots are hidden)
src/modules/reveal.js   scroll fade-ins and the FAQ behaviour
src/modules/events.js   event deck: tabs, countdown, details panel, .ics
src/modules/globe.js    the /companies/ globe: dotted continents, city nodes, arcs, company and student fans
src/modules/chrome.js   header state, mobile drawer, lite toggle, hidden admin entry
src/styles/             tokens.css, base.css, components.css, chrome.css, sections.css, pages.css, globe.css
public/fonts/           self-hosted Source Serif 4 and Source Sans 3 (OFL)
reference/screenshots/  captures of the reference site
```

**Light and dark theme:** the colours follow LeetCode (orange `#FFA116` on black and white). Visitors get their OS setting
until they use the sun/moon button in the header, which is remembered. Both palettes are in `src/styles/tokens.css`.

**Lite mode** (no fade-ins, no transitions) turns on for visitors who use the footer "Reduced motion" toggle or have
reduced motion set in their OS.
