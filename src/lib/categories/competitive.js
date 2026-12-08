// Competitive programming: contest results and a ratings leaderboard.
import { el, emptyState } from '../render.js';
import { getAchievements, getAllStudents, groupLabel } from '../data.js';
import { achievementList, filterBar, readState, yearOptions, GROUP_OPTIONS, matchesBatch, noMatch, memberStudents, byNewest, byBestPlace } from '../achievements.js';
import { load, section } from './common.js';

const PLATFORMS = { leetcode: ['LeetCode', 'leetcode_rating'], codeforces: ['Codeforces', 'codeforces_rating'], codechef: ['CodeChef', 'codechef_rating'] };
const SORTS = [['newest', 'Newest'], ['best', 'Best rank']];
const DEFAULTS = { year: '', group: '', q: '', sort: 'newest', platform: 'leetcode' };
const TOP = 25;

export async function render(box, { openStudent }) {
  const [resultsReq, studentsReq] = [getAchievements({ category: 'competitive-programming' }), getAllStudents()];
  const both = Promise.all([resultsReq, studentsReq]);
  await load(box, both, ([results, students]) => draw(box, results, students, openStudent));
}

function draw(box, results, students, openStudent) {
  const rated = students.filter((s) => Object.values(PLATFORMS).some(([, col]) => s[col] != null));
  if (!results.length && !rated.length) {
    box.replaceChildren(emptyState('Contest results and ratings will appear here once they are added.'));
    return;
  }
  const state = readState(Object.keys(DEFAULTS), DEFAULTS, { sort: SORTS.map(([v]) => v), platform: Object.keys(PLATFORMS), group: ['elite', 'batch-2'] });
  const barBox = el('div', 'fbar-wrap');
  const resultsSec = section('Contest results', 'cp-results');
  const resultsBox = el('div', 'csec__body');
  resultsSec.append(resultsBox);
  const boardSec = section('Ratings leaderboard', 'cp-board');
  const boardBox = el('div', 'csec__body');
  boardSec.append(boardBox);
  let showAll = false;

  const bar = filterBar(
    barBox,
    [
      { key: 'year', label: 'Year', options: yearOptions([...results.map((r) => r.batch), ...rated.map((s) => s.batch)]) },
      { key: 'group', label: 'Group', options: GROUP_OPTIONS },
      { key: 'q', label: 'Search results', search: true, placeholder: 'Contest, organiser or name' },
      { key: 'sort', label: 'Sort results', options: SORTS, sticky: true },
    ],
    state,
    DEFAULTS,
    () => {
      showAll = false;
      paint();
    },
  );

  function paint() {
    // Results
    const q = state.q.toLowerCase();
    let rows = results.filter((r) => matchesBatch(r.batch, state));
    if (q) rows = rows.filter((r) => [r.title, r.organiser, r.result, r.team_name, ...memberStudents(r).map((m) => m.full_name)].some((v) => (v || '').toLowerCase().includes(q)));
    rows = [...rows].sort(state.sort === 'best' ? byBestPlace : byNewest);
    bar.setCount(rows.length, results.length);
    if (!results.length) resultsBox.replaceChildren(emptyState('Contest results will be listed here once they are added.'));
    else if (!rows.length) resultsBox.replaceChildren(noMatch(clearAll));
    else achievementList(resultsBox, rows, openStudent);

    // Leaderboard
    const [name, col] = PLATFORMS[state.platform];
    const switcher = el('div', 'psw');
    switcher.setAttribute('role', 'group');
    switcher.setAttribute('aria-label', 'Platform');
    Object.entries(PLATFORMS).forEach(([key, [label]]) => {
      const b = el('button', 'psw__btn', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(key === state.platform));
      b.addEventListener('click', () => {
        state.platform = key;
        showAll = false;
        const url = new URL(location.href);
        if (key === DEFAULTS.platform) url.searchParams.delete('platform');
        else url.searchParams.set('platform', key);
        history.replaceState(null, '', url);
        paint();
      });
      switcher.append(b);
    });
    const ranked = rated
      .filter((s) => s[col] != null && matchesBatch(s.batch, state))
      .sort((a, b) => b[col] - a[col] || a.full_name.localeCompare(b.full_name));
    const parts = [switcher];
    if (!ranked.length) {
      const any = rated.some((s) => s[col] != null);
      parts.push(any ? noMatch(clearAll) : emptyState(`No ratings have been added for ${name} yet.`));
    } else {
      const list = el('ol', 'lboard');
      ranked.slice(0, showAll ? ranked.length : TOP).forEach((s, i) => {
        const li = el('li', 'lboard__row');
        const b = el('button', 'lboard__name', s.full_name);
        b.type = 'button';
        b.addEventListener('click', () => openStudent(s.id));
        li.append(el('span', 'lboard__rank', String(i + 1)), b, el('span', 'lboard__group', groupLabel(s.batch)), el('span', 'lboard__rating', String(s[col])));
        list.append(li);
      });
      parts.push(list);
      if (ranked.length > TOP && !showAll) {
        const more = el('button', 'fbar__clear lboard__more', `Show all ${ranked.length}`);
        more.type = 'button';
        more.addEventListener('click', () => {
          showAll = true;
          paint();
          boardBox.querySelector('.lboard__row:nth-child(26) button')?.focus();
        });
        parts.push(more);
      }
    }
    boardBox.replaceChildren(...parts);
  }

  function clearAll() {
    Object.assign(state, { year: '', group: '', q: '' });
    bar.sync();
    const url = new URL(location.href);
    ['year', 'group', 'q'].forEach((k) => url.searchParams.delete(k));
    history.replaceState(null, '', url);
    paint();
  }

  box.replaceChildren(barBox, resultsSec, boardSec);
  paint();
}
