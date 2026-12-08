// Public reads. Only published rows and public columns come back (enforced by RLS in the database).
import { supabase } from './supabase.js';

// Never throws: a network failure or a denied read answers with `fallback`, so no caller sees an unhandled rejection
// `failures` counts reads that errored, so a page can tell "could not be loaded" from "slow" or "empty"
let failures = 0;
export const failureCount = () => failures;
async function run(query, fallback = []) {
  if (!supabase || !query) {
    failures++;
    return fallback;
  }
  try {
    const { data, error } = await query;
    if (error) {
      failures++;
      console.warn('Read failed:', error.message || error);
      return fallback;
    }
    return data ?? fallback;
  } catch (error) {
    failures++;
    console.warn('Read failed:', error?.message || error);
    return fallback;
  }
}

// Stale-while-revalidate for read-only public data. The last good answer is kept in sessionStorage for ten
// minutes: a page opens straight from it while a fresh read refreshes the copy for the next page.
// Only non-empty answers are stored, so a failed read never becomes a cached "nothing here".
const CACHE_TTL = 10 * 60e3;
const cacheKey = (key) => `hope-data:${key}`;
function readCache(key) {
  try {
    const raw = sessionStorage.getItem(cacheKey(key));
    if (!raw) return undefined;
    const { t, v } = JSON.parse(raw);
    return Date.now() - t < CACHE_TTL ? v : undefined;
  } catch {
    return undefined;
  }
}
function writeCache(key, v) {
  try {
    sessionStorage.setItem(cacheKey(key), JSON.stringify({ t: Date.now(), v }));
  } catch {
    /* storage full or blocked */
  }
}
const hasData = (v) => (Array.isArray(v) ? v.length > 0 : v != null && Object.keys(v).length > 0);
async function runCached(key, build, fallback = []) {
  const fresh = run(build(), fallback).then((v) => {
    if (hasData(v)) writeCache(key, v);
    return v;
  });
  const hit = readCache(key);
  if (hit === undefined) return fresh;
  return hit;
}
// Forget cached answers and memoised requests, so a Retry asks the database again
export function resetData() {
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith('hope-data:'))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* storage blocked */
  }
  batchesRequest = undefined;
  statsRequest = undefined;
  allStudentsRequest = undefined;
}

// Resolve with `fallback` if a request takes longer than `ms` or fails, so a slow network never holds the page
export function withTimeout(promise, fallback, ms = 10000) {
  let timer;
  const late = new Promise((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([Promise.resolve(promise).catch(() => fallback), late]).finally(() => clearTimeout(timer));
}

// Waits up to `ms` for a request. Resolves { value, timedOut }; on a timeout the request keeps running,
// so the caller can show a message now and re-render when `promise` finally answers.
export async function settle(promise, ms = 8000) {
  const TIMED_OUT = Symbol('timed out');
  const value = await withTimeout(promise, TIMED_OUT, ms);
  return value === TIMED_OUT ? { value: undefined, timedOut: true } : { value, timedOut: false };
}

// Stand-in photos from public/photos for sample rows, until the college's real photos arrive.
// Only rows flagged is_sample get one, so a real record never shows a stock image.
// Within one list no photo is used twice: a row takes its preferred picture (so a person keeps the
// same face where possible) or the next free one, and once the pool is used up the rest show initials.
// The student portraits are split by who is in them, and a sample student is only given a portrait
// that plausibly fits the first name; a name that matches no pool shows the designed initials tile.
const FEMALE_NAMES = new Set(
  'aadhya abinaya aishwarya ananya anitha bhavana charumathi deepika divya diya fathima gayathri harini janani kavya keerthana lavanya meera monisha nandhini nithya nivetha pooja priya sandhya shruti sneha swetha uma yamini zara'.split(' '),
);
const studentPool = (n) => n.map((x) => `student-${String(x).padStart(2, '0')}`);
const POOLS = {
  studentF: studentPool([1, 3, 6, 9, 11]),
  studentM: studentPool([5, 7, 8, 10, 12]),
  mentor: ['mentor-01', 'mentor-02', 'mentor-03'],
  event: ['gallery-02', 'gallery-07', 'gallery-12', 'gallery-11', 'gallery-10', 'gallery-04', 'event-01'],
  project: ['project-02', 'project-04', 'gallery-06', 'gallery-08', 'gallery-01'],
};
const hash = (text) => [...String(text)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
const studentKind = (r) => (FEMALE_NAMES.has(String(r.full_name || '').trim().split(/\s+/)[0].toLowerCase()) ? 'studentF' : 'studentM');

function withStandIns(rows, field, kind) {
  const taken = { studentF: new Set(), studentM: new Set(), [kind]: new Set() };
  const given = new Map();
  rows.forEach((r, i) => {
    if (!r.is_sample || r[field]) return;
    const k = kind === 'student' ? studentKind(r) : kind;
    const pool = POOLS[k];
    if (taken[k].size >= pool.length) return;
    let at = hash(r.id ?? i) % pool.length;
    while (taken[k].has(at)) at = (at + 1) % pool.length;
    taken[k].add(at);
    given.set(r, `/photos/${pool[at]}.jpg`);
  });
  return rows.map((r) => (given.has(r) ? { ...r, [field]: given.get(r) } : r));
}

const studentPhotos = (rows) => withStandIns(rows, 'photo_path', 'student');

const STUDENT_COLUMNS =
  'id, full_name, photo_path, is_sample, employment, company, package_lpa, skills, certifications, is_alumni, is_featured, leetcode_rating, codeforces_rating, codechef_rating, batch:batches(id, slug, name, year, track)';

// ---------- Batches by passing-out year and group ----------
// Labels for the two groups a year can have. The database stores only the track key.
export const TRACKS = { elite: 'HOPE Elite', 'batch-2': 'HOPE Batch 2' };
const TRACK_ORDER = Object.keys(TRACKS);
export const trackLabel = (track) => TRACKS[track] || '';

// The passing-out year of the batch that is training now: from July the next calendar year, before that this year.
// Computed from today's date in India, never hard-coded.
export function currentPassingYear(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: 'numeric' }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year').value);
  const month = Number(parts.find((p) => p.type === 'month').value);
  return month >= 7 ? year + 1 : year;
}
export const isInTraining = (year) => year >= currentPassingYear();
export const statusLabel = (year) => (isInTraining(year) ? 'In training' : 'Passed out');

// "2027 · HOPE Elite", or the batch's own name when it has no year and group
export const groupLabel = (batch) => (batch?.year && TRACKS[batch.track] ? `${batch.year} · ${TRACKS[batch.track]}` : batch?.name || '');

// /batches/2027/?group=elite, or /batches/<slug>/ for a batch without a year and group. `extra` adds query values (tab, student).
export function batchHref(batch, extra = {}) {
  const hasYear = batch.year && TRACKS[batch.track];
  const q = new URLSearchParams();
  if (hasYear) q.set('group', batch.track);
  Object.entries(extra).forEach(([k, v]) => v && q.set(k, v));
  const query = q.toString();
  return `${hasYear ? `/batches/${batch.year}/` : `/batches/${batch.slug}/`}${query ? `?${query}` : ''}`;
}

const trackRank = (t) => (TRACK_ORDER.includes(t) ? TRACK_ORDER.indexOf(t) : TRACK_ORDER.length);
let batchesRequest;
// One request per page load, shared by the navigation, the page and the home sections
export function getBatches() {
  batchesRequest ??= runCached('batches', () =>
    supabase?.from('batches').select('id, slug, name, description, starts_on, ends_on, year, track, is_sample').order('sort_order').order('name'),
  ).then((rows) => {
    if (!rows.length) batchesRequest = undefined; // a failed or empty answer may be retried
    return [...rows].sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || trackRank(a.track) - trackRank(b.track));
  });
  return batchesRequest;
}

// [{ year, groups: [batch...], status }] ascending from a batch list; batches without a year and group are left out
export function yearsFrom(batches) {
  const years = new Map();
  batches.forEach((b) => {
    if (!b.year || !TRACKS[b.track]) return;
    if (!years.has(b.year)) years.set(b.year, []);
    years.get(b.year).push(b);
  });
  return [...years.entries()].sort((a, b) => a[0] - b[0]).map(([year, groups]) => ({ year, groups, status: statusLabel(year) }));
}
export const getBatchYears = async () => yearsFrom(await getBatches());

export const getStudents = async (batchId) =>
  studentPhotos(await run(supabase?.from('students').select(STUDENT_COLUMNS).eq('batch_id', batchId).order('full_name')));

export const getAlumni = async () => studentPhotos(await runCached('alumni', () => supabase?.from('students').select(STUDENT_COLUMNS).eq('is_alumni', true).order('full_name')));

// Highly placed students marked by admins for the Top placements wall
export const getFeatured = async () =>
  studentPhotos(
    await run(
      supabase
        ?.from('students')
        .select('id, full_name, photo_path, is_sample, employment, company, package_lpa, batch:batches(slug, name)')
        .eq('is_featured', true)
        .order('package_lpa', { ascending: false, nullsFirst: false }),
    ),
  );

// Admins who chose to appear on the site: name, designation and photo only (see public.get_team)
export const getTeam = () => runCached('team', () => supabase?.rpc('get_team'));

// { batchId: { students, placed } } from public student rows
let statsRequest;
export function getBatchStats() {
  statsRequest ??= loadBatchStats().then((stats) => {
    if (!Object.keys(stats).length) statsRequest = undefined; // an empty answer may be a failed one: retry next time
    return stats;
  });
  return statsRequest;
}
async function loadBatchStats() {
  const rows = await runCached('batch-stats', () => supabase?.from('students').select('batch_id, company'));
  const stats = {};
  rows.forEach((r) => {
    if (!r.batch_id) return;
    stats[r.batch_id] ??= { students: 0, placed: 0 };
    stats[r.batch_id].students++;
    if (r.company) stats[r.batch_id].placed++;
  });
  return stats;
}

// Every published student with ratings, for the leaderboard, placements and certifications pages
let allStudentsRequest;
export function getAllStudents() {
  allStudentsRequest ??= runCached('students', () => supabase?.from('students').select(STUDENT_COLUMNS).order('full_name')).then((rows) => {
    if (!rows.length) allStudentsRequest = undefined;
    return studentPhotos(rows);
  });
  return allStudentsRequest;
}
// The in-training students who stand out: featured first, then the best contest rating, then name
export const bestRating = (s) => Math.max(0, ...[s.leetcode_rating, s.codeforces_rating, s.codechef_rating].map((n) => Number(n) || 0));
export async function getTopStudents(limit = 6) {
  const rows = (await getAllStudents()).filter((s) => s.batch?.year && isInTraining(s.batch.year));
  return rows
    .sort((a, b) => Number(!!b.is_featured) - Number(!!a.is_featured) || bestRating(b) - bestRating(a) || a.full_name.localeCompare(b.full_name))
    .slice(0, limit);
}
export const getPlacements = async () => (await getAllStudents()).filter((s) => s.company && s.company.trim());

export const getFeaturedAchievements = async (limit = 4) => {
  const rows = await getAchievements();
  return rows.filter((a) => a.is_featured).slice(0, limit);
};

// Contest and hackathon results; limit to a category and/or one batch
export async function getAchievements({ category, batchId } = {}) {
  return runCached(`achievements:${category || ''}:${batchId || ''}`, () => {
    let q = supabase
      ?.from('achievements')
      .select(
        'id, category, title, organiser, result, position, achieved_on, team_name, summary, url, image_path, is_featured, is_sample, batch:batches(id, slug, name, year, track), members:achievement_members(role, student:students(id, full_name, photo_path, is_sample, batch:batches(year, track)))',
      )
      .order('achieved_on', { ascending: false, nullsFirst: false });
    if (q && category) q = q.eq('category', category);
    if (q && batchId) q = q.eq('batch_id', batchId);
    return q;
  });
}

// Projects with their team members; pass a batch id to limit to one batch
export async function getProjects(batchId) {
  let q = supabase
    ?.from('projects')
    .select('id, title, summary, tech, kind, image_path, is_sample, repo_url, demo_url, is_featured, batch:batches(slug, name), members:project_members(role, student:students(id, full_name, photo_path, is_sample))')
    .order('is_featured', { ascending: false })
    .order('title');
  if (q && batchId) q = q.eq('batch_id', batchId);
  const rows = withStandIns(await run(q), 'image_path', 'project');
  return rows.map((p) => ({
    ...p,
    members: (p.members || []).map((m) => ({ ...m, student: m.student && studentPhotos([m.student])[0] })),
  }));
}

// Live numbers for "HOPE in numbers" (counts only what the public can see)
export const getStats = () => runCached('stats', () => supabase?.rpc('get_hope_stats'), null);

// 24 → "24 LPA", 9.5 → "9.5 LPA"
export const formatPackage = (lpa) => (lpa == null ? '' : `${Number(lpa)} LPA`);

export const getMentors = async () =>
  withStandIns(
    await runCached('mentors', () => supabase?.from('mentors').select('id, full_name, role, department, teaches, photo_path, is_sample').order('sort_order').order('full_name')),
    'photo_path',
    'mentor',
  );

export const getEvents = async () =>
  withStandIns(
    await runCached('events', () => supabase?.from('events').select('id, title, starts_at, ends_at, venue, summary, description, poster_path, register_url, is_sample').order('starts_at')),
    'poster_path',
    'event',
  );

// Companies where students and alumni are placed or working, most common first
export async function getCompanies() {
  const rows = await run(supabase?.from('students').select('company').not('company', 'is', null));
  const counts = new Map();
  rows.forEach(({ company }) => {
    const name = company.trim();
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

// Companies with their placed students, for the /companies/ globe.
// Students link to a company by name (case and extra spaces ignored).
export const companyKey = (name) => String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
export async function getCompanyMap() {
  const [companies, students] = await Promise.all([
    run(supabase?.from('companies').select('id, name, city, country, lat, lng, website, logo_path').order('name')),
    run(supabase?.from('students').select(STUDENT_COLUMNS).not('company', 'is', null).order('full_name')).then(studentPhotos),
  ]);
  const byKey = new Map(companies.map((c) => [companyKey(c.name), { ...c, students: [] }]));
  const unlisted = new Map(); // student companies with no row (or no location) yet
  for (const s of students) {
    const key = companyKey(s.company);
    if (!key) continue;
    const c = byKey.get(key);
    if (c) c.students.push(s);
    else {
      if (!unlisted.has(key)) unlisted.set(key, { name: s.company.trim(), students: [] });
      unlisted.get(key).students.push(s);
    }
  }
  const all = [...byKey.values()];
  const mapped = all.filter((c) => c.lat != null && c.lng != null);
  const missing = [...all.filter((c) => c.lat == null || c.lng == null), ...unlisted.values()].filter((c) => c.students.length);

  // Group mapped companies by city; a company without a city gets a place of its own
  const cities = new Map();
  for (const c of mapped) {
    const key = c.city ? `${companyKey(c.city)}|${companyKey(c.country)}` : `at|${c.lat.toFixed(2)},${c.lng.toFixed(2)}`;
    if (!cities.has(key)) cities.set(key, { key, name: c.city || c.name, country: c.country || '', companies: [] });
    cities.get(key).companies.push(c);
  }
  for (const city of cities.values()) {
    city.lat = city.companies.reduce((n, c) => n + c.lat, 0) / city.companies.length;
    city.lng = city.companies.reduce((n, c) => n + c.lng, 0) / city.companies.length;
    city.companies.sort((a, b) => b.students.length - a.students.length || a.name.localeCompare(b.name));
  }
  const list = [...cities.values()].sort(
    (a, b) => b.companies.reduce((n, c) => n + c.students.length, 0) - a.companies.reduce((n, c) => n + c.students.length, 0),
  );
  return { cities: list, missing };
}

// { slot: path } for the design photo slots (gallery, tracks, split panels)
export async function getSiteMedia() {
  const rows = await run(supabase?.from('site_media').select('slot, path'));
  return Object.fromEntries(rows.map((r) => [r.slot, r.path]));
}

// "Placed at Zoho" / "Works at Freshworks"
export function employmentLine(student) {
  if (!student.company) return '';
  return `${student.employment === 'working' ? 'Works at' : 'Placed at'} ${student.company}`;
}

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const partsFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

export const formatDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : '');
export const formatTime = (iso) => (iso ? timeFmt.format(new Date(iso)) : '');
export function dateParts(iso) {
  const parts = partsFmt.formatToParts(new Date(iso));
  return { day: parts.find((p) => p.type === 'day')?.value, month: parts.find((p) => p.type === 'month')?.value };
}
