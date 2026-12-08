// /alumni/: graduates with filters (year, group, placement, company), search, sort and a grid or list view.
// Every choice is mirrored in the address (defaults left out), so a reload or a shared link shows the same list.
import { initInner } from './inner.js';
import '../styles/achievements.css';
import { getAlumni, getProjects, formatPackage } from '../lib/data.js';
import { peopleResults } from '../lib/people.js';
import { el, emptyState } from '../lib/render.js';
import { filterBar, readState, writeState, yearOptions, GROUP_OPTIONS, matchesBatch, noMatch } from '../lib/achievements.js';
import { load } from '../lib/categories/common.js';

const box = document.querySelector('.alumni-body');
const statsBox = document.querySelector('.alumni-stats');

const STATUS = [['', 'Any status'], ['working', 'Working'], ['placed', 'Placed'], ['none', 'Not placed yet']];
const SORTS = [['name', 'Name, A to Z'], ['package', 'Highest package'], ['year', 'Year, newest first']];
const DEFAULTS = { year: '', group: '', status: '', company: '', q: '', sort: 'name', view: 'grid' };

const statusOf = (s) => (!s.company ? 'none' : s.employment === 'working' ? 'working' : 'placed');

// Every figure comes from the rows currently shown
function renderStats(rows) {
  if (!rows.length) {
    statsBox.hidden = true;
    return;
  }
  const placed = rows.filter((a) => a.company).length;
  const paid = rows.filter((a) => a.package_lpa != null);
  const top = paid.reduce((best, a) => (!best || Number(a.package_lpa) > Number(best.package_lpa) ? a : best), null);
  const average = paid.reduce((sum, a) => sum + Number(a.package_lpa), 0) / (paid.length || 1);
  const cards = [
    ['Graduates', rows.length, 'In this list'],
    ...(top
      ? [
          ['Top package', formatPackage(top.package_lpa), top.company ? `At ${top.company}` : ''],
          ['Average package', formatPackage(Math.round(average * 10) / 10), `Across ${paid.length} published`],
        ]
      : []),
    ['Placement rate', `${Math.round((placed / rows.length) * 100)}%`, `${placed} of ${rows.length} placed or working`],
  ];
  statsBox.replaceChildren(
    ...cards.map(([label, value, sub]) => {
      const card = el('div', 'astat-card');
      card.append(el('span', 'astat-label', label), el('span', 'astat-value', String(value)));
      if (sub) card.append(el('span', 'astat-sub', sub));
      return card;
    }),
  );
  statsBox.hidden = false;
}

function draw(all) {
  if (!all.length) {
    statsBox.hidden = true;
    box.replaceChildren(emptyState('No alumni have been listed yet.'));
    return;
  }
  const companies = [...new Set(all.filter((a) => a.company?.trim()).map((a) => a.company.trim()))].sort((a, b) => a.localeCompare(b));
  const saved = (() => {
    try {
      return localStorage.getItem('hope-view') === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  })();
  const years = yearOptions(all.map((a) => a.batch));
  const state = readState(Object.keys(DEFAULTS), { ...DEFAULTS, view: saved }, {
    year: years.map(([v]) => v).filter(Boolean),
    group: ['elite', 'batch-2'],
    status: ['working', 'placed', 'none'],
    sort: SORTS.map(([v]) => v),
    view: ['grid', 'list'],
    company: companies,
  });
  const barBox = el('div', 'fbar-wrap');
  const results = el('div', 'alumni-results');
  const list = peopleResults(results, { showBatch: true });
  // Long lists are shown 12 at a time; a filter change starts again from the first 12
  const PAGE = 12;
  let limit = PAGE;
  const more = el('div', 'pb__more');
  const moreBtn = el('button', 'btn btn--ghost');
  moreBtn.type = 'button';
  const moreNote = el('p', 'pb__shown');
  moreNote.setAttribute('role', 'status');
  more.append(moreBtn, moreNote);
  moreBtn.addEventListener('click', () => {
    limit += PAGE;
    paint(false);
  });
  box.replaceChildren(barBox, results, more);

  const bar = filterBar(
    barBox,
    [
      { key: 'year', label: 'Year', options: years },
      { key: 'group', label: 'Group', options: GROUP_OPTIONS },
      { key: 'status', label: 'Placement', options: STATUS },
      { key: 'company', label: 'Company', options: [['', 'All companies'], ...companies.map((c) => [c, c])] },
      { key: 'q', label: 'Search', search: true, placeholder: 'Name, skill or company' },
      { key: 'sort', label: 'Sort', options: SORTS, sticky: true },
    ],
    state,
    DEFAULTS,
    () => {
      limit = PAGE;
      paint(true);
    },
  );
  // Grid or list switch sits at the end of the bar's footer
  const views = el('div', 'pb__views');
  views.setAttribute('role', 'group');
  views.setAttribute('aria-label', 'Layout');
  const viewBtns = ['grid', 'list'].map((v) => {
    const b = el('button', 'pb__view', v === 'grid' ? 'Grid' : 'List');
    b.type = 'button';
    b.addEventListener('click', () => {
      state.view = v;
      try {
        localStorage.setItem('hope-view', v);
      } catch {
        /* storage blocked */
      }
      writeState(state, DEFAULTS);
      paint(true);
    });
    views.append(b);
    return b;
  });
  bar.foot.append(views);

  function paint(animate) {
    const q = state.q.toLowerCase();
    let rows = all.filter(
      (a) =>
        matchesBatch(a.batch, state) &&
        (!state.status || statusOf(a) === state.status) &&
        (!state.company || a.company?.trim() === state.company) &&
        (!q || [a.full_name, a.company, ...(a.skills || []), ...(a.certifications || [])].some((v) => (v || '').toLowerCase().includes(q))),
    );
    rows = rows.sort((a, b) => {
      if (state.sort === 'package') return (b.package_lpa ?? -1) - (a.package_lpa ?? -1) || a.full_name.localeCompare(b.full_name);
      if (state.sort === 'year') return (b.batch?.year ?? 0) - (a.batch?.year ?? 0) || a.full_name.localeCompare(b.full_name);
      return a.full_name.localeCompare(b.full_name);
    });
    bar.setCount(rows.length, all.length);
    renderStats(rows);
    viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent.toLowerCase() === state.view)));
    list.show(rows.slice(0, limit), state.view, noMatch('No alumni match those filters. Use Clear filters above to see everyone again.'), animate);
    more.hidden = rows.length <= PAGE;
    moreBtn.hidden = rows.length <= limit;
    moreBtn.textContent = `Show ${Math.min(PAGE, rows.length - limit)} more`;
    moreNote.textContent = rows.length <= limit ? `Showing all ${rows.length}` : `Showing ${limit} of ${rows.length}`;
  }

  paint(false);
  getProjects().then((projects) => list.setProjects(projects));
  const id = new URLSearchParams(location.search).get('student');
  const s = id && all.find((x) => x.id === id);
  if (s) list.open(s);
}

initInner();
load(box, getAlumni, draw, 'Alumni', { kind: 'cards', count: 8 });
