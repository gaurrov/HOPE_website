// One batch year: /batches/2027/ with its two groups (HOPE Elite, HOPE Batch 2), chosen with ?group=.
// Old links (/batches/elite/, /batches/view/?b=elite) are resolved to their year and group first.
import { initInner } from './inner.js';
import {
  getBatches, yearsFrom, getBatchStats, getStudents, getProjects, getAchievements,
  TRACKS, trackLabel, statusLabel, batchHref, formatDate, settle, resetData, failureCount,
} from '../lib/data.js';
import { el, skeleton } from '../lib/render.js';
import { peopleBrowser, projectCards, placementsBoard } from '../lib/people.js';
import { achievementList } from '../lib/achievements.js';
import { markNavCurrent } from '../modules/chrome.js';

const $ = (sel) => document.querySelector(sel);
const title = $('.page__title');
const tabs = [...document.querySelectorAll('.ptab')];
const panels = Object.fromEntries(tabs.map((t) => [t.dataset.tab, document.getElementById(`panel-${t.dataset.tab}`)]));
const TAB_NAMES = tabs.map((t) => t.dataset.tab);
const TRACK_KEYS = Object.keys(TRACKS);

const params = new URLSearchParams(location.search);
const seg = location.pathname.match(/^\/batches\/([^/]+)\/?$/)?.[1];
const wanted = decodeURIComponent(seg && seg !== 'view' ? seg : params.get('b') || '').toLowerCase();

function setStat(name, value) {
  const dd = document.querySelector(`[data-stat="${name}"]`);
  dd.textContent = value == null ? '-' : `${value}${dd.dataset.suffix || ''}`;
}

function setUrl(mutate) {
  const url = new URL(location.href);
  mutate(url.searchParams);
  history.replaceState(null, '', url);
}

// Per-group data is fetched once, when the group is first shown
const loaded = new Map();
function loadGroup(batch) {
  if (!loaded.has(batch.id)) {
    loaded.set(
      batch.id,
      Promise.all([
        getStudents(batch.id),
        getProjects(batch.id),
        getAchievements({ batchId: batch.id }),
      ]).then(([students, projects, achievements]) => ({ students, projects, achievements })),
    );
  }
  return loaded.get(batch.id);
}

function notFound(message, years, retry = false) {
  document.title = 'Batch not found | HOPE';
  title.textContent = 'No batch here';
  $('.yhead').hidden = true;
  $('.year-body').hidden = true;
  $('.notfound__text').textContent = message;
  const links = $('.notfound__links');
  links.replaceChildren();
  const add = (href, text) => {
    const li = el('li');
    const a = el('a', '', text);
    a.href = href;
    li.append(a);
    links.append(li);
  };
  years.forEach((y) => add(`/batches/${y.year}/`, `${y.year} batch`));
  $('.loading').hidden = true;
  add('/batches/', 'All batches');
  if (retry) {
    const li = el('li');
    const b = el('button', 'btn btn--sm btn--ghost', 'Retry');
    b.type = 'button';
    b.addEventListener('click', () => {
      resetData();
      location.reload();
    });
    li.append(b);
    links.prepend(li);
  }
  $('.notfound').hidden = false;
}

// ---------- A year ----------
function showYear(year, years, batches, { standalone = false } = {}) {
  const groups = Object.fromEntries(batches.map((b) => [b.track || b.slug, b]));
  const keys = standalone ? [batches[0].slug] : TRACK_KEYS;
  const first = keys.find((k) => groups[k]);
  const asked = params.get('group');
  const fallback = groups.elite ? 'elite' : first;
  let current = standalone ? first : TRACKS[asked] ? asked : fallback;
  let token = 0;
  let currentTab = params.get('tab');

  const head = $('.yhead');
  const body = $('.year-body');
  const switchBox = $('.gswitch');
  const sumBox = $('.gsum');
  const stats = {};

  if (standalone) {
    title.textContent = batches[0].name;
    head.querySelector('.yhead__status').textContent = [formatDate(batches[0].starts_on), formatDate(batches[0].ends_on)].filter(Boolean).join(' to ');
    switchBox.hidden = true;
    sumBox.hidden = true;
  } else {
    title.textContent = `${year} batch`;
    head.querySelector('.yhead__status').replaceChildren(el('span', 'status', statusLabel(year)), ` · Passing-out year ${year}`);
    const i = years.findIndex((y) => y.year === year);
    const nav = $('.yhead__years');
    const link = (y, label) => {
      const a = el('a', '', `${label}: ${y.year}`);
      a.href = `/batches/${y.year}/`;
      return a;
    };
    nav.replaceChildren(...[years[i - 1] && link(years[i - 1], 'Earlier'), years[i + 1] && link(years[i + 1], 'Later')].filter(Boolean));
    nav.hidden = !nav.children.length;
  }

  // Group switch (links) and the two summary blocks, which switch the group too
  const switchLinks = [];
  const sumBlocks = [];
  if (!standalone) {
    TRACK_KEYS.forEach((k) => {
      const b = groups[k];
      if (b) {
        const a = el('a', 'gswitch__item', TRACKS[k]);
        a.href = batchHref(b);
        a.dataset.group = k;
        switchLinks.push(a);
        const block = el('a', 'gblock');
        block.href = batchHref(b);
        block.dataset.group = k;
        block.append(el('span', 'gblock__year', String(year)), el('h2', 'gblock__name', TRACKS[k]), el('span', 'gblock__flag', 'Showing below'));
        const when = [formatDate(b.starts_on), formatDate(b.ends_on)].filter(Boolean).join(' to ');
        if (when) block.append(el('p', 'gblock__dates', when));
        if (b.description) block.append(el('p', 'gblock__desc', b.description));
        const meta = el('p', 'gblock__meta', '');
        block.append(meta);
        sumBlocks.push(block);
        getBatchStats().then((all) => {
          const s = all[b.id];
          meta.textContent = s?.students ? `${s.students} ${s.students === 1 ? 'student' : 'students'}${s.placed ? `, ${s.placed} placed or working` : ''}` : 'No students listed yet';
          stats[k] = s;
        });
      } else {
        const off = el('span', 'gswitch__item gswitch__item--off', `${TRACKS[k]}, not published`);
        off.setAttribute('aria-disabled', 'true');
        switchLinks.push(off);
        sumBlocks.push(el('p', 'gblock gblock--missing', `${TRACKS[k]} for ${year} has not been published yet.`));
      }
    });
    switchBox.replaceChildren(...switchLinks);
    sumBox.replaceChildren(...sumBlocks);
    body.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-group]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      choose(a.dataset.group);
    });
  }

  tabs.forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));
  $('.ptabs').addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    tabs[to].focus();
    showTab(tabs[to].dataset.tab);
  });

  function showTab(name) {
    currentTab = name;
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panels[t.dataset.tab].hidden = !on;
    });
    setUrl((q) => (name === 'students' ? q.delete('tab') : q.set('tab', name)));
  }

  function markCurrent() {
    [...switchLinks, ...sumBlocks].forEach((n) => {
      if (!n.dataset.group) return;
      const on = n.dataset.group === current;
      n.classList.toggle('is-current', on);
      if (on) n.setAttribute('aria-current', 'true');
      else n.removeAttribute('aria-current');
    });
  }

  function choose(key) {
    if (key === current) return;
    current = key;
    document.querySelectorAll('dialog.profile').forEach((d) => d.close());
    setUrl((q) => {
      q.delete('student');
      if (key === fallback) q.delete('group');
      else q.set('group', key);
    });
    render();
  }

  async function render() {
    const mine = ++token;
    const batch = groups[current];
    markCurrent();
    const label = batch ? (standalone ? batch.name : `${year} batch, ${TRACKS[current]}`) : `${year} batch`;
    document.title = `${label} | HOPE`;
    const text = $('.gdetail__text');
    const bodyStats = $('.stats--batch');
    const tabsWrap = $('.gtabs');
    if (!batch) {
      text.textContent = `${trackLabel(current) || 'This group'} for ${year} has not been published yet.`;
      text.hidden = false;
      bodyStats.hidden = true;
      tabsWrap.hidden = true;
      return;
    }
    text.hidden = true;
    bodyStats.hidden = false;
    tabsWrap.hidden = false;
    document.querySelectorAll('[data-stat]').forEach((dd) => (dd.textContent = '...'));
    text.replaceChildren(skeleton('students', 'rows', 4));
    text.hidden = false;
    tabsWrap.hidden = true;
    const failedBefore = failureCount();
    const request = loadGroup(batch);
    const { value, timedOut } = await settle(request, 5000);
    if (mine !== token) return;
    const failed = failureCount() > failedBefore && (timedOut || !value.students.length);
    if (timedOut || failed) {
      bodyStats.hidden = true;
      text.textContent = failed
        ? 'This group could not be loaded. Check your connection and try again. '
        : 'This group is taking longer than usual to load. It will appear here as soon as it arrives. ';
      const retry = el('button', 'btn btn--sm btn--ghost', 'Retry');
      retry.type = 'button';
      retry.addEventListener('click', () => {
        resetData();
        loaded.delete(batch.id);
        render();
      });
      text.append(retry);
      if (!failed) request.then(() => mine === token && render());
      return;
    }
    text.hidden = true;
    tabsWrap.hidden = false;
    const { students, projects, achievements } = value;
    const placed = students.filter((s) => s.company);
    const top = Math.max(...placed.map((s) => Number(s.package_lpa) || 0), 0);
    setStat('students', students.length);
    setStat('placed', placed.length);
    setStat('top', top || null);
    setStat('projects', projects.length);

    // A group with no students has nothing to browse: one sentence and no tabs
    if (!students.length) {
      bodyStats.hidden = true;
      text.textContent = `No students have been listed for ${label} yet.`;
      text.hidden = false;
      tabsWrap.hidden = true;
      return;
    }
    const browser = peopleBrowser(panels.students, { emptyText: '' });
    const openById = (id) => {
      const s = students.find((x) => x.id === id);
      if (s) browser.open(s);
    };
    const who = standalone ? batch.name : `${TRACKS[current]} ${year}`;
    projectCards(panels.projects, projects, openById, who);
    placementsBoard(panels.placements, students, (s) => browser.open(s), who);
    achievementList(panels.achievements, achievements, openById, `No contest or hackathon results recorded for ${who} yet.`);
    browser.set(students, projects);
    const tab = currentTab;
    showTab(TAB_NAMES.includes(tab) ? tab : 'students');
  }

  head.classList.remove('is-pending');
  body.classList.remove('is-pending');
  body.hidden = false;
  return (async () => {
    // A deep link to a student of the other group switches to that group first
    const student = params.get('student');
    if (student && !standalone) {
      const lists = await Promise.all(batches.map(async (b) => [b, (await loadGroup(b)).students]));
      const owner = lists.find(([, s]) => s.some((x) => x.id === student));
      if (owner) current = owner[0].track;
    }
    if (!standalone && groups[current] && current !== fallback) setUrl((q) => q.set('group', current));
    markNavCurrent();
    await render();
  })();
}

async function start() {
  $('.loading').replaceChildren(skeleton('batch', 'rows', 3));
  const failedBefore = failureCount();
  const request = getBatches();
  const { value, timedOut } = await settle(request, 4000);
  const batches = value || [];
  const failed = failureCount() > failedBefore;
  const years = yearsFrom(batches);
  document.querySelectorAll('.is-pending').forEach((n) => n.classList.remove('is-pending'));
  $('.loading').hidden = true;
  if (!batches.length) {
    const asked = /^\d{4}$/.test(wanted);
    notFound(timedOut && !failed ? 'Batch details are taking longer than usual to load. They will appear here as soon as they arrive.' : 'Batch details could not be loaded. Check your connection and try again.', [], true);
    title.textContent = asked ? `${wanted} batch` : 'Batch';
    document.title = `${asked ? `${wanted} batch` : 'Batch'} | HOPE`;
    if (timedOut && !failed) {
      request.then((late) => {
        if (late.length) location.reload();
        else if (failureCount() > failedBefore) $('.notfound__text').textContent = 'Batch details could not be loaded. Check your connection and try again.';
      });
    }
    return;
  }

  // 1. a four-digit year
  if (/^\d{4}$/.test(wanted)) {
    const year = Number(wanted);
    const inYear = batches.filter((b) => b.year === year && TRACKS[b.track]);
    if (!inYear.length) return notFound(`There is no HOPE batch for ${year}.`, years);
    return showYear(year, years, inYear);
  }

  // 2. an old slug: send it to its year and group, keeping the tab and student
  const legacy = batches.find((b) => b.slug === wanted);
  if (legacy?.year && TRACKS[legacy.track]) {
    history.replaceState(null, '', batchHref(legacy, { tab: params.get('tab'), student: params.get('student') }));
    params.set('group', legacy.track);
    const inYear = batches.filter((b) => b.year === legacy.year && TRACKS[b.track]);
    return showYear(legacy.year, years, inYear);
  }
  // A batch with no year or group keeps its own page
  if (legacy) return showYear(null, years, [legacy], { standalone: true });

  notFound(wanted ? `There is no HOPE batch called ${wanted}.` : 'There is no HOPE batch at this address.', years);
}

initInner();
start();
