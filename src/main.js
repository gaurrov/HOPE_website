// Home: hero, About HOPE, Current top students and Current batches, all from the live records.
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/chrome.css';
import './styles/sections.css';

// Old section links keep working: the events and mentors sections now have pages of their own
const MOVED = { events: '/events/', mentors: '/mentors/', team: '/mentors/' };
const hash = decodeURIComponent(location.hash.slice(1));
// Wait for the page's own view transition to finish first, or the browser logs a skipped transition
if (MOVED[hash]) setTimeout(() => location.replace(MOVED[hash]), 400);

import { fillAllFrames, setSiteMedia, photoUrl, recordFrame } from './frames.js';
import {
  getSiteMedia, getBatches, getBatchStats, getStats, getTopStudents, yearsFrom, isInTraining, statusLabel,
  batchHref, groupLabel, employmentLine, TRACKS, withTimeout,
} from './lib/data.js';
import { el, emptyState } from './lib/render.js';
import { load } from './lib/categories/common.js';
import { reveal } from './modules/reveal.js';
import { setupChrome } from './modules/chrome.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const $ = (sel) => document.querySelector(sel);

// ---------- The About figures (get_hope_stats) ----------
function renderNumbers(stats) {
  const dl = $('.about__stats');
  const cells = [...dl.querySelectorAll('[data-num]')];
  let any = false;
  cells.forEach((dd) => {
    const v = stats?.[dd.dataset.num];
    const n = v == null ? null : Number(v);
    const empty = n == null || n === 0;
    if (!empty) any = true;
    dd.textContent = empty ? '-' : `${n}${dd.dataset.suffix || ''}`;
  });
  if (any) dl.hidden = false;
  else dl.remove();
}

// ---------- Current top students ----------
// One line of what makes the student stand out: best contest rating, else where they work, else skills
function highlight(s) {
  const ratings = [['LeetCode', s.leetcode_rating], ['Codeforces', s.codeforces_rating], ['CodeChef', s.codechef_rating]].filter(([, r]) => r != null);
  if (ratings.length) {
    const [name, r] = ratings.sort((a, b) => b[1] - a[1])[0];
    return `${name} ${r}`;
  }
  return employmentLine(s) || (s.skills || []).slice(0, 3).join(', ');
}

function drawTops(box, students) {
  if (!students.length) {
    box.replaceChildren(emptyState('No students from the batches in training have been listed yet.'));
    return;
  }
  const list = el('ul', 'tops__list');
  students.forEach((s) => {
    const li = el('li', 'top');
    const a = el('a', 'top__link');
    a.href = batchHref(s.batch, { student: s.id });
    const text = el('span', 'top__text');
    text.append(el('span', 'top__name', s.full_name), el('span', 'top__group', groupLabel(s.batch)));
    const line = highlight(s);
    if (line) text.append(el('span', 'top__line', line));
    a.append(recordFrame({ path: s.photo_path, alt: '', className: 'top__photo', initialsOf: s.full_name }), text);
    a.setAttribute('aria-label', `${s.full_name}, ${groupLabel(s.batch)}${line ? `, ${line}` : ''}. Open profile`);
    li.append(a);
    list.append(li);
  });
  box.replaceChildren(list);
  fillAllFrames(box);
  reveal('.tops__list > li', { stagger: 0.05 });
}

// ---------- Current batches ----------
function drawBatches(box, [batches, stats]) {
  const years = yearsFrom(batches).filter((y) => isInTraining(y.year));
  if (!years.length) {
    box.replaceChildren(emptyState('No batches in training have been listed yet.'));
    return;
  }
  const haveStats = Object.keys(stats).length > 0; // a failed count read must not read as "no students"
  const list = el('ul', 'cbatch__list');
  years.forEach(({ year, groups }) => {
    const li = el('li', 'cbatch');
    const lead = el('div', 'cbatch__lead');
    const h = el('h3', 'cbatch__year');
    const yl = el('a', '', String(year));
    yl.href = `/batches/${year}/`;
    h.append(yl);
    lead.append(h, el('p', 'cbatch__status', statusLabel(year)));

    const rows = el('ul', 'cbatch__groups');
    Object.keys(TRACKS).forEach((track) => {
      const b = groups.find((g) => g.track === track);
      if (!b) return;
      const row = el('li', 'cbatch__group');
      const a = el('a', 'cbatch__name', TRACKS[track]);
      a.href = batchHref(b);
      const n = stats[b.id]?.students || 0;
      row.append(a);
      if (haveStats) row.append(el('span', 'cbatch__count', n ? plural(n, 'student', 'students') : 'No students listed yet'));
      rows.append(row);
    });
    const open = el('a', 'cbatch__open', `Open ${year}`);
    open.href = `/batches/${year}/`;
    li.append(lead, rows, open);
    list.append(li);
  });
  box.replaceChildren(list);
  reveal('.cbatch', { stagger: 0.05 });
}

function boot() {
  setupChrome();
  reveal('main section:not(.hero) h2');

  // Every request starts at once. The bundled hero photo shows straight away; if an admin has uploaded
  // one (site-media lookup), it replaces it when the answer arrives.
  fillAllFrames();
  withTimeout(getSiteMedia(), {}, 6000).then((media) => {
    setSiteMedia(media);
    document.querySelectorAll('[data-photo].has-photo > img').forEach((img) => {
      const url = photoUrl(img.parentElement.dataset.photo);
      if (url && !img.src.endsWith(url)) img.src = url;
    });
    // A slot with no bundled file was hidden; an uploaded photo brings it back
    document.querySelectorAll('[data-photo].frame--empty').forEach((f) => {
      if (!photoUrl(f.dataset.photo)) return;
      f.hidden = false;
      f.classList.remove('frame--empty');
      delete f.dataset.filled;
    });
    fillAllFrames();
  });
  // Figures fill in when they arrive; with no records they are removed rather than shown as dashes
  getStats().then(renderNumbers);
  load($('.tops__body'), getTopStudents, (rows) => drawTops($('.tops__body'), rows), 'Students', { kind: 'tiles', count: 6 });
  load($('.cbatches__body'), () => Promise.all([getBatches(), getBatchStats()]), (data) => drawBatches($('.cbatches__body'), data), 'Batches', { kind: 'rows', count: 2 });
}

if (!MOVED[hash]) boot();
