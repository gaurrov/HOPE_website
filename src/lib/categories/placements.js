// Placements: summary, highest packages, companies and the full list.
import { el, emptyState } from '../render.js';
import { getPlacements, employmentLine, formatPackage, groupLabel } from '../data.js';
import { packageBoard } from '../people.js';
import { filterBar, readState, writeState, yearOptions, GROUP_OPTIONS, matchesBatch, noMatch } from '../achievements.js';
import { load, section, statsList } from './common.js';

const SORTS = [['package', 'Package, high to low'], ['name', 'Name, A to Z'], ['year', 'Year, newest first']];
const DEFAULTS = { year: '', group: '', company: '', q: '', sort: 'package' };

export async function render(box, { openStudent }) {
  await load(box, getPlacements(), (rows) => draw(box, rows, openStudent), 'Placements');
}

function draw(box, all, openStudent) {
  if (!all.length) {
    box.replaceChildren(emptyState('Placements will be listed here as offers come in.'));
    return;
  }
  const companies = [...new Set(all.map((s) => s.company.trim()))].sort((a, b) => a.localeCompare(b));
  const state = readState(Object.keys(DEFAULTS), DEFAULTS, { sort: SORTS.map(([v]) => v), group: ['elite', 'batch-2'], company: companies });
  const barBox = el('div', 'fbar-wrap');
  const statsBox = el('div', 'cstats');
  const topSec = section('Highest packages', 'pl-top');
  const topBox = el('div', 'csec__body');
  topSec.append(topBox);
  const coSec = section('Companies', 'pl-co');
  const coBox = el('div', 'csec__body');
  coSec.append(coBox, el('p', 'globe-link'));
  const globe = el('a', '', 'See the companies on the globe');
  globe.href = '/companies/';
  coSec.lastChild.append(globe);
  const allSec = section('All placements', 'pl-all');
  const allBox = el('div', 'csec__body');
  allSec.append(allBox);

  const bar = filterBar(
    barBox,
    [
      { key: 'year', label: 'Year', options: yearOptions(all.map((s) => s.batch)) },
      { key: 'group', label: 'Group', options: GROUP_OPTIONS },
      { key: 'company', label: 'Company', options: [['', 'All companies'], ...companies.map((c) => [c, c])] },
      { key: 'q', label: 'Search', search: true, placeholder: 'Name or company' },
      { key: 'sort', label: 'Sort', options: SORTS, sticky: true },
    ],
    state,
    DEFAULTS,
    () => paint(),
  );

  function clearAll() {
    Object.assign(state, { year: '', group: '', company: '', q: '' });
    bar.sync();
    writeState(state, DEFAULTS);
    paint();
  }

  function paint() {
    const q = state.q.toLowerCase();
    const base = all.filter((s) => matchesBatch(s.batch, state) && (!q || s.full_name.toLowerCase().includes(q) || s.company.toLowerCase().includes(q)));
    const rows = base.filter((s) => !state.company || s.company.trim() === state.company);
    bar.setCount(rows.length, all.length);
    const packages = rows.map((s) => Number(s.package_lpa)).filter((n) => n > 0);
    const avg = packages.length ? Math.round((packages.reduce((a, b) => a + b, 0) / packages.length) * 10) / 10 : 0;
    const stats = statsList([
      ['Placed or working', rows.length],
      ['Companies', new Set(rows.map((s) => s.company.trim().toLowerCase())).size],
      ['Top package', packages.length ? formatPackage(Math.max(...packages)) : ''],
      ['Average package', avg ? formatPackage(avg) : ''],
    ]);
    statsBox.replaceChildren(...(stats ? [stats] : []));

    if (!rows.length) {
      const none = noMatch(clearAll);
      topSec.hidden = true;
      coSec.hidden = true;
      allBox.replaceChildren(none);
      return;
    }
    topSec.hidden = false;
    coSec.hidden = false;
    const withPackage = rows.filter((s) => s.package_lpa != null).sort((a, b) => b.package_lpa - a.package_lpa || a.full_name.localeCompare(b.full_name)).slice(0, 5);
    topSec.hidden = !withPackage.length;
    topBox.replaceChildren(...(withPackage.length ? [packageBoard(withPackage, (s) => openStudent(s.id))] : []));

    // Companies come from the rows before the company filter so the choice stays visible
    const counts = new Map();
    base.forEach((s) => counts.set(s.company.trim(), (counts.get(s.company.trim()) || 0) + 1));
    const ul = el('ul', 'copicks');
    [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .forEach(([name, n]) => {
        const li = el('li');
        const b = el('button', 'copick', name);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(state.company === name));
        b.append(el('span', 'copick__n', String(n)));
        b.addEventListener('click', () => {
          state.company = state.company === name ? '' : name;
          bar.sync();
          writeState(state, DEFAULTS);
          paint();
        });
        li.append(b);
        ul.append(li);
      });
    coBox.replaceChildren(ul);

    const sorted = [...rows].sort((a, b) => {
      if (state.sort === 'name') return a.full_name.localeCompare(b.full_name);
      if (state.sort === 'year') return (b.batch?.year ?? 0) - (a.batch?.year ?? 0) || a.full_name.localeCompare(b.full_name);
      return (b.package_lpa ?? -1) - (a.package_lpa ?? -1) || a.full_name.localeCompare(b.full_name);
    });
    const list = el('ul', 'plist');
    sorted.forEach((s) => {
      const li = el('li', 'plist__row');
      const b = el('button', 'lboard__name', s.full_name);
      b.type = 'button';
      b.addEventListener('click', () => openStudent(s.id));
      li.append(b, el('span', 'plist__job', employmentLine(s)), el('span', 'plist__group', groupLabel(s.batch)), el('span', 'plist__pkg', formatPackage(s.package_lpa) || '-'));
      list.append(li);
    });
    allBox.replaceChildren(list);
  }

  box.replaceChildren(barBox, statsBox, topSec, coSec, allSec);
  paint();
}
