---
name: new-page
description: Checklist for adding a new public page to the HOPE site (e.g. /companies/). Use when creating any new top-level or inner page so it is built, linked from the shared nav and footer, and works in lite mode.
---

Add the page `$ARGUMENTS` (a folder name like `companies`) by doing every step below. Copy an existing inner page (`companies/index.html` or `alumni/index.html`) as the starting point rather than writing the HTML from scratch.

1. **HTML entry** `<name>/index.html`. Per-page `<title>` and description stay in the file; everything shared comes from `partials/` through three placeholders:
   - `<!--@include head-->` inside `<head>` (favicon, theme-color, font preloads, the lite/full script, the view-transition opt-in);
   - `<!--@include header-->` and `<!--@include footer-->` inside `<body>`, after the skip link `<a class="skip" href="#main">Skip to content</a>`;
   - add the page key and nav link once in `partials/header.html` (the bar, which has dropdown groups for Batches and Achievements, and the drawer, with a `data-nav="<key>"` attribute) and in the "Pages" column of `partials/footer.html`, and add the key to `PAGES` in `vite-plugins/partials.js` (that is what marks `aria-current="page"`; the build fails if the key can't be derived);
   - a `<script type="module" src="/src/pages/<name>.js">`.
2. **Page script** `src/pages/<name>.js`: import `initInner` (and `isLite` if needed) from `./inner.js`, which loads tokens, base, components, chrome and pages CSS and sets up the drawer, header and lite toggle (no Lenis, no terminal). Call `initInner()` first. Put page-only CSS in `src/styles/<name>.css` and import it from the script. Heavy libraries (like Three.js) go behind a dynamic `import()` so other pages don't load them.
3. **Build input**: add the page to `build.rollupOptions.input` in `vite.config.js`, or it won't exist in `dist/`. If the page is one template serving many addresses (like `/batches/<x>/`), add the route to `ROUTES` in `vite.config.js` and the matching rewrite to `vercel.json` in the same change, and keep the two in sync.
4. **Nav and footer**: done once in the partials (step 1); nothing to copy into other pages.
5. **Data**: public reads go in `src/lib/data.js` through the `run()` helper, which returns a fallback on error; only published rows come back because of RLS. Every list needs a written empty state.
6. **Docs**: add a row to the pages table in `README.md`, the page to the "Pages:" line in `reference.md`, and the entry name to the list in `CLAUDE.md`. For lists with filters, reuse `filterBar()` from `src/lib/achievements.js` so the state lives in the URL.
7. **Verify** with `/check-ui` on the new page: desktop, 375px and lite mode, with no console errors, then `npm run build`.

Follow the design rules in CLAUDE.md: light tokens only, serif headings, no gradients or glows, sentence case, no apply or join actions.
