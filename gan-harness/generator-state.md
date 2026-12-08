# Generator State: Round 5 (final)

## Built this round
- Loading skeletons: `skeleton()` in `src/lib/render.js` (static blocks, tokens only, `aria-hidden`, with a visually hidden "Loading ..." status) used by the shared `load()` helper (home, alumni, mentors, events, placements, hackathons, certifications, competitive), `/batches/`, `/batches/<year>/` and `/achievements/`. Shapes: rows, tiles, cards, deck. Cached answers (sessionStorage) draw at once.
- Failure vs slow: `failureCount()` in `src/lib/data.js`; a failed read shows "could not be loaded" with Retry, a slow one keeps "taking longer than usual", and a slow request that later fails swaps to the failure note.
- Empty states reworded as facts ("No contest or hackathon results recorded for HOPE Batch 2 2027 yet.").
- Alumni: Show more aligned left under a rule, "Show 12 more" plus "Showing 12 of 26".
- Events deck: card rows share a subgrid, so posters align; 3 cards fit exactly on desktop, 2 on tablet.
- Admin achievements save: upsert new members, then delete only removed ones; roles kept.
- Year page tabs wrap at 375; drawer close button 48px; sample student photos are chosen by first name (female and male pools, initials tile once a pool is used up); real records never get stock photos.

## Verified
lint, build; Playwright at 1440 and 390, light and dark, 14 pages: 0 console errors, no sideways scroll; delayed and aborted Supabase requests show skeleton then note.

## Known gaps
- Admin screens still need a sign-in to test. Gender-by-name for sample photos is a small heuristic list.
