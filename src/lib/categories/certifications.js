// Certifications: certificates aggregated from student records, with their holders.
import { el, emptyState } from '../render.js';
import { getAllStudents, groupLabel } from '../data.js';
import { aggregateCertificates, filterBar, readState, writeState, yearOptions, GROUP_OPTIONS, matchesBatch, noMatch } from '../achievements.js';
import { load, statsList } from './common.js';

const SORTS = [['holders', 'Most holders'], ['name', 'Name, A to Z']];
const DEFAULTS = { year: '', group: '', q: '', sort: 'holders' };

export async function render(box, { openStudent }) {
  await load(box, getAllStudents(), (students) => draw(box, students, openStudent), 'Certifications');
}

function draw(box, students, openStudent) {
  const holders = students.filter((s) => s.certifications?.length);
  if (!holders.length) {
    box.replaceChildren(emptyState('Certifications will be listed here as students add them.'));
    return;
  }
  const state = readState(Object.keys(DEFAULTS), DEFAULTS, { sort: SORTS.map(([v]) => v), group: ['elite', 'batch-2'] });
  const barBox = el('div', 'fbar-wrap');
  const statsBox = el('div', 'cstats');
  const listBox = el('div', 'csec__body');
  const bar = filterBar(
    barBox,
    [
      { key: 'year', label: 'Year', options: yearOptions(holders.map((s) => s.batch)) },
      { key: 'group', label: 'Group', options: GROUP_OPTIONS },
      { key: 'q', label: 'Search', search: true, placeholder: 'Certificate or name' },
      { key: 'sort', label: 'Sort', options: SORTS, sticky: true },
    ],
    state,
    DEFAULTS,
    () => paint(),
  );
  const total = aggregateCertificates(holders).length;

  function clearAll() {
    Object.assign(state, { year: '', group: '', q: '' });
    bar.sync();
    writeState(state, DEFAULTS);
    paint();
  }

  function paint() {
    const q = state.q.toLowerCase();
    const pool = holders.filter((s) => matchesBatch(s.batch, state));
    let certs = aggregateCertificates(pool);
    if (q) certs = certs.filter((c) => c.name.toLowerCase().includes(q) || c.holders.some((h) => h.full_name.toLowerCase().includes(q)));
    certs.sort((a, b) => (state.sort === 'name' ? a.name.localeCompare(b.name) : b.holders.length - a.holders.length || a.name.localeCompare(b.name)));
    bar.setCount(certs.length, total);
    const earned = certs.reduce((n, c) => n + c.holders.length, 0);
    const people = new Set(certs.flatMap((c) => c.holders.map((h) => h.id)));
    const stats = statsList([['Certificates earned', earned], ['Different certificates', certs.length], ['Students holding one', people.size]]);
    statsBox.replaceChildren(...(stats ? [stats] : []));
    if (!certs.length) {
      listBox.replaceChildren(noMatch(clearAll));
      return;
    }
    const list = el('ul', 'certs');
    certs.forEach((c) => {
      const li = el('li', 'cert');
      const d = el('details', 'cert__details');
      const sum = el('summary', 'cert__sum');
      sum.append(el('span', 'cert__name', c.name), el('span', 'cert__count', `${c.holders.length} ${c.holders.length === 1 ? 'holder' : 'holders'}`));
      const ul = el('ul', 'cert__holders');
      [...c.holders]
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
        .forEach((h) => {
          const item = el('li');
          const b = el('button', 'result__person', h.full_name);
          b.type = 'button';
          b.addEventListener('click', () => openStudent(h.id));
          item.append(b, el('span', 'result__role', ` ${groupLabel(h.batch)}`));
          ul.append(item);
        });
      d.append(sum, ul);
      li.append(d);
      list.append(li);
    });
    listBox.replaceChildren(list);
  }

  box.replaceChildren(barBox, statsBox, listBox);
  paint();
}
