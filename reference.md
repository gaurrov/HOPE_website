# HOPE frontend reference

This file is the single source of truth for how the HOPE (House of Programming Expertise)
website should look, move and scroll. It has two halves:

1. **Teardown** of the reference site, https://devfest.gdgchennai.in/, captured on 2026-10-21
   in a 1440×900 Chromium viewport. Screenshots are in `reference/screenshots/`.
2. **HOPE design system**: the light, institutional design the site uses today.
   When you build a new page or section, follow part 2. Part 1 is history only.

Notation in part 1: **Observed** means I saw it in the live DOM or a screenshot. **Inferred** means
it's a reasonable reading of the evidence that I didn't confirm in source.

---

## Part 1: Teardown of devfest.gdgchennai.in (historical)

> Historical. This teardown inspired the earlier dark, motion-heavy build. Its scroll choreography, pinned scenes,
> smooth-scroll library, glow and glyph treatments no longer apply: the site is now a calm light design (see Part 2).
> Keep it for context, do not copy rules from it.

### 1.1 Stack

| Layer | What it uses | Evidence |
|---|---|---|
| Framework | Next.js App Router, built with Turbopack | `/_next/static/chunks/turbopack-*.js`, `self.__next_f` RSC payloads |
| Styling | Tailwind CSS (utility classes such as `bg-ink text-paper`, `max-sm:-translate-y-[8%]`) | class names |
| Smooth scroll | **Lenis** (`window.lenis`, `html.lenis`, `html.lenis-stopped` while the intro plays) | globals and `<html>` classes |
| Scroll choreography | **GSAP ScrollTrigger** with pinning (`.pin-spacer` wrappers around pinned sections) | DOM |
| Text splitting | Per-character and per-line spans that start at `translate(0%, 100%)` and slide up. This matches GSAP SplitText output, with `aria-hidden` on the pieces and the real text kept for screen readers. | inline styles, accessibility tree |
| 3D | **Three.js r185** (`window.__THREE__ = "185"`) on 3 WebGL2 canvases, plus one 2D canvas | canvas contexts |
| Font | Google Sans (variable, opsz 17–18, wght 400–700) for everything | computed styles |
| Images | Next `<Image>` serving WebP at `w=1080` and `w=1920`, `object-cover`, lazy-loaded | `img.currentSrc` |

### 1.2 Global chrome (present on every screen)

- **Black page** (`#000`) with off-white text (`#f0f0f0`, token `paper`). Colour comes only from the
  four Google brand colours (blue, red, yellow, green) and from photographs.
- **Top-right controls**: two square, rounded icon buttons (account, menu). Each has a thin
  multi-colour gradient border and a soft coloured glow. *Observed.*
- **Menu**: a fixed full-screen overlay revealed with `clip-path: circle(0 at x y)` growing out
  of the button. *Observed* (closed state is `circle(0px at 0px 0px)`).
- **Scroll progress bar**: a thin track centred along the bottom edge, about 50% of the viewport
  wide. The fill is a blue→red→yellow→green gradient that grows with page progress. *Observed in
  every scroll screenshot.*
- **Previous / next section buttons**: round glowing buttons in the bottom-left and bottom-right
  corners. A single "scroll down" button sits centred in the hero. *Observed.*
- **Page-transition curtain**: a fixed black layer at `z-index: 999`, parked at
  `clip-path: inset(0 0 100%)` and wiped across on route change. *Observed (parked state); wipe inferred.*
- **Lite version**: a footer toggle and an intro link ("I don't like animations") switch to a
  static version. Lite is a first-class mode, not an afterthought.

### 1.3 Scroll model

- Lenis smooths the native scroll and GSAP ScrollTrigger reads it, so pinned sections run on
  real scroll position. The page is 11,946px tall (about 13 viewports).
- Each wheel gesture travelled about one viewport (750px of wheel input gave roughly 938px of
  movement), and the position settled at section boundaries. That points to **section snapping**
  (Lenis or ScrollTrigger `snap`). *Inferred.*
- Pinned section lengths, measured as DOM height in viewports: Hero 1.0, Statement 0.64,
  About 2.87 (horizontal scroll), Location/Save the date 2.25, Vibe 3.61, warp 1.0. Sponsors,
  partners and footer are normal flow.

### 1.4 Section-by-section choreography

| # | Section | What happens | Screenshot |
|---|---|---|---|
| 0 | **Boot gate** | White screen with the brand logo in four colours. Primary button "Enter the DevFest experience", secondary text link "I don't like animations". Scroll is locked (`lenis-stopped`). | `01-boot-gate.png` |
| 1 | **Logo mask → tunnel** | After Enter, the logo's fill becomes a window showing event photos (the logo shape acts as a mask). The camera then zooms through the logo into black space, and photos fly past in 3D depth, coming at the viewer like a tunnel. About 3 seconds, not scroll-driven. | `02-logo-mask.png`, `03-photo-tunnel.png` |
| 2 | **Hero** | The photos settle into a **curved cylinder wall** wrapping around the camera and rotating slowly. In front: a huge extruded 3D wordmark (WebGL) and two glowing pill buttons ("Get tickets", "See Agenda"), with a round scroll-down button. | `04-hero-ring.png` |
| 3 | **Statement** | Three huge lines ("Get ready to join the / biggest tech festival. / Hosted by GDG Chennai.") revealed line by line. 3D brand shapes (blocks, brackets) **drop with physics** and pile up over the text. | `05-statement-physics.png` |
| 4 | **About (horizontal)** | Pinned. The "About DevFest" heading enters character by character, then a strip of **parallelogram photo cards** (skewed edges that interlock) moves sideways as you scroll down. Each card is a full-bleed photo with a dark bottom gradient, a bold title and a two-line description. | `06-about-horizontal.png`, `07-about-cards.png` |
| 5 | **Transition** | A grey-blue overlay rises over the last cards while the next heading ("Location") fades in large and blurred. | `08-transition-dim.png` |
| 6 | **Location → Save the date** | Pinned, and the only light section (sky-blue background). The venue photo first appears as an **edge-detected line drawing**, then fills in with colour. The heading swaps from "Location" to "Save the Date", and the date, a note and a CTA rise in over the photo. | `09-location-sketch.png`, `10-save-the-date.png` |
| 7 | **Warp** | The light sky drains to black from the bottom up, and a **starfield of brand glyphs** (hearts, plus signs, brackets, dots in the four colours) streams outward from the centre like hyperspace. | `11-warp-field.png` |
| 8 | **"What's your DevFest vibe?"** | Pinned. A single-line headline far wider than the viewport **moves right to left** across the screen while floating 3D brackets drift around it. | `12-vibe-heading.png` |
| 9 | **Present / Attend** | Two full-bleed photo panels separated by a **diagonal cut** (`clip-path: polygon(0 0, 60% 0, 40% 100%, 0 100%)` and its mirror, with a 4px gap). Large title, paragraph and a CTA on each side; the right side is right-aligned. | `13-diagonal-split.png` |
| 10 | **Sponsors** | Calm and centred. Tier labels (Platinum, Gold) with white monochrome logos. A floating 3D bracket keeps the visual language. | `14-sponsors.png` |
| 11 | **Community partners** | Infinite logo marquee. The list is duplicated, and the copy is `aria-hidden`. | — |
| 12 | **Footer** | "See you there!" with two glow buttons, an extruded 3D logo, a row of round glowing social buttons, small links and a disclaimer. | `15-footer.png` |

### 1.5 How images are used

- **Photos carry all the colour and emotion.** The UI is black and white; photographs supply warmth.
- Photos are **never shown as plain rectangles**. They appear as a logo mask, as panels flying in
  3D, on a curved cylinder, in skewed parallelograms, as an edge-detected sketch, or cut by a diagonal.
- Every photo that has text on it gets a **dark gradient from the bottom** for legibility, and the
  text sits bottom-left.
- The same small set of photos is **reused** across intro, hero and cards, so 10–15 good photos
  are enough for the whole site.
- Logos are monochrome white SVGs, so a mixed set of sponsor brands stays calm on black.

### 1.6 Motion principles drawn from the reference

1. **One opening show, then scroll is in charge.** Only the intro runs on a timer. Everything
   after it is scrubbed to scroll position, so the visitor controls the pace.
2. **Pin, then transform.** Each big idea gets a pinned stage where scroll drives one transformation:
   horizontal travel, sketch→photo, warp speed, or a heading crossing the screen.
3. **Text rises from a mask.** Headings arrive line by line or character by character, sliding up
   from behind a clip. Text never just fades in.
4. **Brand shapes as connective tissue.** The same small set of brand glyphs (brackets, dots) appears
   in the physics drop, the warp field, around the vibe heading and next to sponsors.
5. **Lite mode is a real mode.** The reference offers the opt-out before the first animation plays.

### 1.7 Scroll motion details (second pass, small wheel steps)

- **Wheel input is amplified.** A 120px wheel tick moved the page 150px (about 1.25×), and Lenis smooths the glide. *Observed.*
- **The hero tilts away.** Scrolling out of the hero pitches the photo cylinder towards the camera, so it
  curves like a bowl, while the 3D wordmark rises off the top. *Observed in frames between 0 and 450px.*
- **3D brackets persist across sections.** The same extruded bracket shapes appear over the statement and
  stay through the "About DevFest" heading. They tumble in 3D, drift at different depths and never stop moving. *Observed.*
- **The About strip takes over the wheel.** Inside About, vertical scroll position stayed at 1625px while
  wheel input moved the cards sideways, and the "next" button turned into a right arrow. *Observed; implementation inferred.*

---

## Part 2: HOPE design system (current)

### 2.1 Concept

HOPE is a programme of an engineering college, so the site reads like an institution, not a developer toy: light
background, confident serif headings, one orange accent (LeetCode colours, light and dark), thin rules, real photographs, and plain sentences. Structure comes
from a shared editorial grid (a narrow left label column and a wide right column, separated by hairlines), not from boxes,
shadows or decoration. The only motion is a short fade-in as sections scroll into view.

Never: gradients, glows, backdrop blur, gradient text, glassmorphism, emoji, monospace, floating stickers, pinned scenes,
tilt effects, count-ups or a loading screen.

### 2.2 Colour tokens (`src/styles/tokens.css`)

The colours follow LeetCode: brand orange `#FFA116` on black and white neutrals, in a light and a dark theme. One accent
(orange), neutrals and one error colour. No other hue on public pages. The theme is `data-theme` on `<html>`, set before
paint by `partials/head.html` (a stored choice in `localStorage['hope-theme']`, else the OS setting) and switched by the
sun/moon button in the header (`src/modules/chrome.js`, which also fires a `hope-theme` event the globe listens for).

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | `#F7F8FA` | `#1A1A1A` | page background |
| `--surface` | `#FFFFFF` | `#282828` | header, cards, inputs, dialogs |
| `--surface-2` | `#F2F3F5` | `#303030` | alternate band, placeholders |
| `--ink` / `--ink-2` / `--ink-3` | `#262626` / `#3C3C43` / `#6B6B73` | `#EFF1F6` / `#C4C6CB` / `#9D9DA3` | headings / body / meta (never lighter than `--ink-3`) |
| `--rule` / `--rule-strong` | `#E7E7E9` / `#C7C7CC` | `#3A3A3A` / `#565656` | hairlines and card borders / input borders |
| `--accent` / `--accent-hover` | `#FFA116` / `#F29200` | `#FFA116` / `#FFB23F` | fills, bars, underlines, borders, primary buttons |
| `--accent-ink` / `--accent-ink-hover` | `#A65400` / `#8A4500` | `#FFA116` / `#FFB84D` | text in the accent colour: links, eyebrows, current nav, focus rings (`#FFA116` on white is too faint to read) |
| `--accent-tint` | `#FFF3E0` | `#3A2D1B` | selected chip and tab, hover rows, monogram tiles |
| `--on-accent` | `#1A1A1A` | `#1A1A1A` | text on an orange fill (never white: it fails contrast) |
| `--foot-bg`, `--foot-ink`, `--foot-ink-2`, `--foot-rule` | `#1A1A1A`, `#FFFFFF`, `#B3B3B8` | `#282828`, `#EFF1F6`, `#A8A8AE` | the black footer band |
| `--error` / `--on-error` | `#D4183D` / `#FFFFFF` | `#FF5C7A` / `#1A1A1A` | errors only |
| `--scrim`, `--shadow-pop` | | | drawer and dialog backdrop and the one allowed shadow |

Every new colour needs a value in both themes. The admin area has no theme switch and always uses the light values.

The admin area uses a clearly labelled compatibility block of legacy names (`--bg`, `--fg`, `--mist`, ...). Do not use them in public CSS.

### 2.3 Typography

Self-hosted in `public/fonts/` (latin subset, `font-display: swap`, metric-matched fallbacks): Source Serif 4 (400, 600) for
headings, numerals and the wordmark; Source Sans 3 (400, 600) for everything else. No monospace. Sentence case, no uppercase,
no italics (use weight 600 for emphasis).

- Body 17px, never below 16px for paragraphs, list text, labels and inputs; meta and tags may go to 14px, nothing smaller.
- H1: serif 600, `clamp(2.5rem, 1.2rem + 4.6vw, 4.75rem)`, line height 1.04, letter spacing -0.02em. H2: `clamp(1.75rem, 1.3rem + 1.8vw, 2.5rem)`. H3 22px.
- Eyebrow: sans 600, accent, preceded by a 48px by 3px accent bar on the hero and inner-page titles.
- Numerals (stats, track numbers, package) are serif with lining tabular figures.

### 2.4 Components

- **Buttons:** `.btn` accent fill, `.btn--ghost` 1px accent outline; 44px minimum height, 4px radius, no movement or glow.
- **Header:** sticky bar (white, or `#282828` in dark) with a bottom rule and the light/dark switch, serif wordmark and the links Home, Batches, Achievements, Mentors, Alumni, Events, Companies. **Dropdown nav:** Batches and Achievements are buttons (`aria-expanded`) that open a panel on hover or focus: Batches lists passing-out years with In training or Passed out and the two groups; Achievements lists the four categories. Current page is marked with `aria-current` and an accent underline. Below 768px it becomes a menu button opening a right-hand drawer where those two become accordion rows of at least 56px (focus trap, Esc, inert page). All header, drawer and footer markup lives in `partials/` and is injected by the `hope-partials` Vite plugin: edit once.
- **Footer:** deliberately black band in both themes (part of the LeetCode orange-on-black look) with columns for pages, achievements and contact, and the reduced-motion toggle. Keep its spacing compact.
- **Filter bar** (`filterBar()` in `src/lib/achievements.js`): label-above-field grid shared by alumni, placements, competitive programming, hackathons and certifications: selects, a search box, optional sticky sort, one Clear button, and a result count shown only while a filter is active. State is read from and written to the URL (defaults omitted, invalid values fall back). The no-match line is `noMatch()`.
- **Achievement pages:** `/achievements/` overview rows with fixed-fraction columns; the competitive page is a top-10 leaderboard ranked by contest rating; hackathon and certification pages are ruled lists with team members; the placements page is a numbered board with package figures kept on one line.
- **Show more:** a ghost button under a long list (alumni, 12 at a time).
- **Chips and tabs:** text tabs with a 2px accent underline; chips with `--accent-tint` fill when selected.
- **Cards:** white, 1px rule, 4px radius, border turns accent on hover. Use sparingly: prefer ruled lists.
- **Ruled lists:** the numbered programme list on the home page and the `/batches/` list share one pattern: serif accent number, serif title, text, hairline between rows, row tint on hover.
- **Stats:** `dl.stats`, serif numeral over a sans label, 1px top rule, no boxes.
- **Empty states:** one `.empty` sentence in a dashed box. Say what will appear and when. Never repeat the sentence, and hide search, filters and tabs that would sit above nothing.
- **Dialogs:** `dialog.event-panel` (events and student profiles): white, 8px radius, `--shadow-pop`; a bottom sheet below 560px.

### 2.5 Page layouts

- **Home:** hero (eyebrow, big serif H1, lead, two actions, wide photo), About HOPE on the 3/9 grid with three paragraphs and four live figures (the figures appear only once, in About), six current top students, and the batches in training as ruled rows with serif year numerals. No events, mentors or team here: they have their own pages.
- **`/batches/`:** page header, then one ruled block per passing-out year (newest first) with In training or Passed out and its two groups.
- **`/batches/<year>/`:** crumb, H1, the two groups and live stats, tabs (Students, Projects, Placements), people browser, other years. With no students the tab shows one sentence and no controls.
- **`/achievements/` and `/achievements/<category>/`:** overview of four categories, then one page per category with the filter bar.
- **`/alumni/`:** header, stat row for the filtered rows, filter bar, grid or list, Show more after 12. With no alumni: one sentence only.
- **`/mentors/`, `/events/`:** mentor grid (ruled rows on phones) and the event deck; these short pages do not force a full-screen height, so the footer is not pushed away by empty paper.
- **`/companies/`:** header, readout row, then a globe stage and a company panel of exactly the same height (from 900px; the panel scrolls inside and snaps to whole city blocks). Phones get the list only. With no data: one sentence, no stage.

### 2.6 Motion rules

Native scroll only. The one effect is `reveal()` in `src/modules/reveal.js` (fade and 12px rise, once, never in the first viewport). Under `html.lite` or `prefers-reduced-motion` there are no transitions or fades at all. Never put a CSS transition on a property GSAP also animates on the same element; put hover effects on children or use colour properties on elements GSAP does not touch. The globe is the only canvas.

### 2.7 Image rules

Photos in full colour, fixed aspect ratios (people and posters 4:5, batch and project 3:2, hero 4:5 on desktop), 1px rule outline, 4px radius. Records without a photo show initials on `--surface-2`. Stock photos from `public/photos` are attached in `src/lib/data.js` to `is_sample` rows only, never to real records, and no stock photo repeats inside one list: when the pool runs out the remaining rows show initials. Site slots with no image are hidden, never shown as a grey labelled box.

### 2.8 Pages and data

- **Purpose:** HOPE presents itself; it does not take applications. The college selects batches and assigns mentors. Never add an apply, join or become-a-mentor action. Event registration links are the only outward call to action.
- Pages: `/`, `/batches/`, `/batches/<year>/`, `/achievements/`, `/achievements/<category>/`, `/mentors/`, `/events/`, `/alumni/`, `/companies/`, and the unlisted admin area `/hope-hq/`.
- All content comes from Supabase and RLS decides what is public. Public pages show database rows only: no hard-coded people, batch names or figures (headings must not state counts). Private student details never reach a public page.
- The data pages share `src/lib/people.js`: stats, tabs, toolbar (search, chips, sort, grid and list), results and a profile dialog; views are reachable by URL (`?tab=`, `?student=`, `?group=`).
- Every list has a written empty state.

### 2.9 Rules for new pages

- Start from the three partial placeholders (`<!--@include head-->`, `header`, `footer`) and the shared tokens; follow the `new-page` skill.
- Use the editorial grid and ruled lists before inventing a component; headings serif, text sans, sentence case.
- Check every page at 1440 and 375 wide, in lite mode and with Supabase blocked (empty data).
- Text is at least 16px except meta and tags (14px); contrast at least 4.5:1.
