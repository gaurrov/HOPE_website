// Hackathons: results with teams, filters and a few header figures.
import { el, emptyState } from '../render.js';
import { getAchievements } from '../data.js';
import { achievementList, filterBar, readState, writeState, yearOptions, GROUP_OPTIONS, matchesBatch, noMatch, memberStudents, byNewest, byBestPlace } from '../achievements.js';
import { load, statsList } from './common.js';

const SORTS = [['newest', 'Newest'], ['best', 'Best result']];
const RESULTS = [['', 'All results'], ['podium', 'Podium'], ['winners', 'Winners']];
const DEFAULTS = { year: '', group: '', result: '', q: '', sort: 'newest' };

export async function render(box, { openStudent }) {
  await load(box, getAchievements({ category: 'hackathon' }), (rows) => draw(box, rows, openStudent), 'Hackathons');
}

function draw(box, all, openStudent) {
  if (!all.length) {
    box.replaceChildren(emptyState('Hackathon results will be listed here once they are added.'));
    return;
  }
  const state = readState(Object.keys(DEFAULTS), DEFAULTS, { sort: SORTS.map(([v]) => v), result: ['podium', 'winners'], group: ['elite', 'batch-2'] });
  const barBox = el('div', 'fbar-wrap');
  const statsBox = el('div', 'cstats');
  const listBox = el('div', 'csec__body');
  const bar = filterBar(
    barBox,
    [
      { key: 'year', label: 'Year', options: yearOptions(all.map((r) => r.batch)) },
      { key: 'group', label: 'Group', options: GROUP_OPTIONS },
      { key: 'result', label: 'Result', options: RESULTS },
      { key: 'q', label: 'Search', search: true, placeholder: 'Hackathon, organiser or name' },
      { key: 'sort', label: 'Sort', options: SORTS, sticky: true },
    ],
    state,
    DEFAULTS,
    () => paint(),
  );

  function clearAll() {
    Object.assign(state, { year: '', group: '', result: '', q: '' });
    bar.sync();
    writeState(state, DEFAULTS);
    paint();
  }

  function paint() {
    const q = state.q.toLowerCase();
    let rows = all.filter((r) => matchesBatch(r.batch, state));
    if (state.result === 'podium') rows = rows.filter((r) => r.position && r.position <= 3);
    if (state.result === 'winners') rows = rows.filter((r) => r.position === 1);
    if (q) rows = rows.filter((r) => [r.title, r.organiser, r.result, r.team_name, ...memberStudents(r).map((m) => m.full_name)].some((v) => (v || '').toLowerCase().includes(q)));
    rows = [...rows].sort(state.sort === 'best' ? byBestPlace : byNewest);
    bar.setCount(rows.length, all.length);
    const stats = statsList([
      ['Hackathons', rows.length],
      ['Wins', rows.filter((r) => r.position === 1).length],
      ['Podium finishes', rows.filter((r) => r.position && r.position <= 3).length],
    ]);
    statsBox.replaceChildren(...(stats ? [stats] : []));
    if (!rows.length) listBox.replaceChildren(noMatch(clearAll));
    else achievementList(listBox, rows, openStudent);
  }

  box.replaceChildren(barBox, statsBox, listBox);
  paint();
}
