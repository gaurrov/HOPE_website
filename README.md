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
| `/` | Home: hero, About HOPE with four live figures, six current top students, and the batches now in training. Nothing else; events, mentors and the team have their own pages |
| `/batches/` | Batches grouped by passing-out year (newest first), each year showing its HOPE Elite and HOPE Batch 2 groups, with In training or Passed out |
| `/batches/<year>/` | One passing-out year, e.g. `/batches/2027/`: both groups, live stats, then Students, Projects and Placements tabs. `?group=elite` or `?group=batch-2` narrows to one group; `?tab=projects&student=<id>` links straight to a view. A batch without a year uses its slug. Old slugs such as `/batches/elite/` forward to the year page. Every address is served by `batches/view/index.html` |
| `/achievements/` | Overview of the four categories with the featured results |
| `/achievements/<category>/` | `competitive-programming` (leaderboard by contest rating), `hackathons`, `placements` and `certifications`, each with a filter bar whose state lives in the URL. Served by `achievements/view/index.html` |
| `/alumni/` | Alumni with filters (year, group, placement, company, search), sort, grid or list and a "Show more" button after 12; state in the URL |
| `/mentors/` | The mentors the college assigned, and the team when there is one |
| `/events/` | Coming up and past events, details panel, add to calendar. `?event=<id>` opens one event |
| `/companies/` | Holographic globe (Three.js) of the companies where students are placed or work. The list beside it does the same for keyboard and phone users |
| `/hope-hq/` | **Admin area.** Not linked anywhere. Also opens by clicking the footer HOPE logo 5 times. Needs an admin login. |

The two routes served by one template (`/batches/<x>/` and `/achievements/<x>/`) are written twice: in the `ROUTES`
table in `vite.config.js` (dev and preview) and in `rewrites` in `vercel.json` (production). Keep them in sync.

A batch is one group (HOPE Elite or HOPE Batch 2) for one **passing-out year**. The year that is in training now is
computed from today's date (from July it is next calendar year, before that this year; see `currentPassingYear()` in
`src/lib/data.js`), never hard-coded.

## Data and the admin area (Supabase)

All content (events, batches, students, alumni, mentors, admins, photos) lives in the Supabase project
`lnzpkbazdutogwwhasix`. Admins manage it at `/hope-hq/`:

- **Events**: upcoming and past (decided by the date), with poster, venue and registration link.
- **Students**: public fields (name, photo, batch, company, optional Codeforces, CodeChef and LeetCode ratings from 0 to 4000) plus admin-only fields (roll number, email, phone,
  department, year, job role, LinkedIn, notes). Import and export as CSV. Tick "Alumni" to list someone on the Alumni page.
- **Projects**: title, batch, tech, links, screenshot and team members (with a lead).
- **Achievements**: contest results and hackathons: category, title, organiser, result, numeric position, date, team name,
  summary, link, batch, team members (with a lead), featured and published. List filtered by category.
- **Companies**: name, city (picking a listed city fills in the map position), website, logo. Students join a company by name, so write their company the same way; the tab lists student companies that aren't added yet.
- **Batches**: name, short web name, **passing-out year** and **group** (HOPE Elite or HOPE Batch 2). Only one batch of each
  group is allowed per year; saving a duplicate shows which one exists.
- **Mentors**, **Site photos** (the design photo slots) and **Admins** (invite by email, remove).
- **Sample data**: the mock content (achievements, projects, students, events, mentors, companies, batches) is flagged as sample. Delete all of it in one click from
  this tab once real data is in (children first, batches last); anything an admin adds is never touched.

The About figures on the home page are counted live by `public.get_hope_stats()` from whatever the public can see.

Who can see what is enforced by the database (Row Level Security), not by the website code:

| Data | Public website | Admins |
|---|---|---|
| Events, batches, mentors, companies, achievements (and their members), site photos | Published rows | Everything, can edit |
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
| `hero` | Home hero photo | Landscape, about 4:3. Hidden if empty. |
| `track-*` | Cards in "What you'll learn" | Keep the subject in the left half, since text sits bottom-left |
| `split-left`, `split-right` | The two batch panels (HOPE Elite, HOPE Batch 2) | Left has text at the top left; right has text at the bottom right |

The easiest way is **Admin → Site photos**: upload a photo per slot, no code change needed. Files listed in
`src/photos.js` are a fallback. Student, mentor and event photos are uploaded on their own admin screens.

Use JPG or WebP, at least 1600px on the long edge and under 400 KB each.

## Placeholder text to replace

The contact address `hope@yourcollege.edu` is a placeholder: change `CONTACT_EMAIL` in `vite-plugins/partials.js`.

## Structure

```
index.html              home: hero, About, top students, current batches
partials/               shared head, header (with dropdown nav and drawer) and footer, injected by vite-plugins/partials.js
src/main.js             home boot: all requests start together, render, scroll fade-ins
src/photos.js           photo slot manifest
src/lib/                Supabase client, public data queries (data.js), people browser, filter bar, achievements categories
src/lib/categories/     one module per achievements category (competitive, hackathons, placements, certifications)
src/pages/              page scripts: batches, batch (year page), achievements, achievement (category), alumni, mentors, events, companies
src/admin/              admin area (sign-in, events, students + CSV, projects, achievements, companies, batches, mentors, site photos, admins, sample data)
batches/ batches/view/ achievements/ achievements/view/ alumni/ mentors/ events/ companies/ hope-hq/  page HTML
supabase/               database migrations and Edge Function source
src/frames.js           fills [data-photo] slots (empty site slots are hidden)
src/modules/reveal.js   scroll fade-ins
src/modules/events.js   event deck: tabs, countdown, details panel, .ics, ?event= link
src/modules/globe.js    the /companies/ globe
src/modules/chrome.js   header state, dropdown nav, mobile drawer, lite toggle, hidden admin entry
src/styles/             tokens, base, components, chrome, sections, pages, achievements, people-events, globe, admin
public/fonts/           self-hosted Source Serif 4 and Source Sans 3 (OFL)
reference/screenshots/  captures of the reference site
```

**Light and dark theme:** the colours follow LeetCode (orange `#FFA116` on black and white). Visitors get their OS setting
until they use the sun/moon button in the header, which is remembered. Both palettes are in `src/styles/tokens.css`.

**Lite mode** (no fade-ins, no transitions) turns on for visitors who use the footer "Reduced motion" toggle or have
reduced motion set in their OS.
