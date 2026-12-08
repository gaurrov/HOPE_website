// Builders for contest and hackathon results. Text goes in via textContent, never innerHTML.
import { el, safeUrl, emptyState } from './render.js';
import { formatDate, groupLabel, TRACKS } from './data.js';

// Ruled list of results. `openStudent(id)` opens a member's profile when the student is known.
export function achievementList(box, rows, openStudent, emptyText = 'Results for this group will be shown here.') {
  if (!rows.length) {
    box.replaceChildren(emptyState(emptyText));
    return;
  }
  const list = el('ul', 'results');
  rows.forEach((a) => {
    const li = el('li', 'result');
    const head = el('div', 'result__head');
    head.append(el('h3', 'result__title', a.title), el('p', `result__outcome${a.position && a.position <= 3 ? ' result__outcome--podium' : ''}`, a.result));
    const meta = [a.organiser, formatDate(a.achieved_on), a.team_name, a.batch && groupLabel(a.batch)].filter(Boolean).join(' \u00b7 ');
    li.append(head);
    if (meta) li.append(el('p', 'result__meta', meta));
    if (a.summary) li.append(el('p', 'result__summary', a.summary));
    if (a.members?.length) {
      const people = el('ul', 'result__people');
      people.setAttribute('aria-label', 'Team');
      a.members.forEach((m) => {
        if (!m.student) return;
        const item = el('li');
        const b = el('button', 'result__person', m.student.full_name);
        b.type = 'button';
        b.addEventListener('click', () => openStudent?.(m.student.id));
        item.append(b);
        if (m.role) item.append(el('span', 'result__role', ` (${m.role})`));
        people.append(item);
      });
      li.append(people);
    }
    const link = a.url && safeUrl(a.url);
    if (link) {
      const x = el('a', 'result__link', 'Read more');
      x.href = link;
      x.target = '_blank';
      x.rel = 'noopener';
      li.append(x);
    }
    list.append(li);
  });
  box.replaceChildren(list);
}

// ---------- URL state ----------
// Reads the wanted keys from the address; values not in `allowed[key]` (when given) are ignored
export function readState(keys, defaults = {}, allowed = {}) {
  const q = new URLSearchParams(location.search);
  const state = {};
  keys.forEach((k) => {
    const v = q.get(k);
    state[k] = v && (!allowed[k] || allowed[k].includes(v)) ? v : (defaults[k] ?? '');
  });
  return state;
}
// Writes the state back with replaceState, leaving out empty values and defaults
export function writeState(state, defaults = {}) {
  const url = new URL(location.href);
  Object.entries(state).forEach(([k, v]) => {
    if (!v || v === (defaults[k] ?? '')) url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  });
  history.replaceState(null, '', url);
}

// ---------- Filters ----------
// Year and group choices from the rows that exist (batch years ascending)
export function yearOptions(batches) {
  const years = [...new Set(batches.map((b) => b?.year).filter(Boolean))].sort((a, b) => a - b);
  return [['', 'All years'], ...years.map((y) => [String(y), String(y)])];
}
export const GROUP_OPTIONS = [['', 'All groups'], ...Object.entries(TRACKS)];
export const matchesBatch = (batch, state) =>
  (!state.year || String(batch?.year) === state.year) && (!state.group || batch?.track === state.group);

// A bar of labelled controls. fields: [{ key, label, options: [[value, text]] } | { key, label, search: true }].
// Calls onChange(state) after any change. Returns { setCount(shown, total), sync() }.
export function filterBar(box, fields, state, defaults, onChange) {
  const controls = {};
  const bar = el('div', 'fbar');
  fields.forEach((f, i) => {
    const wrap = el('div', `fbar__field${f.search ? ' fbar__field--search' : ''}`);
    const id = `fb-${f.key}-${i}`;
    const label = el('label', 'fbar__label', f.label);
    label.htmlFor = id;
    let input;
    if (f.search) {
      input = el('input', 'fbar__input');
      input.type = 'search';
      input.placeholder = f.placeholder || '';
      let timer;
      input.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          state[f.key] = input.value.trim();
          change();
        }, 150);
      });
    } else {
      input = el('select', 'fbar__input');
      f.options.forEach(([v, t]) => {
        const o = el('option', '', t);
        o.value = v;
        input.append(o);
      });
      input.addEventListener('change', () => {
        state[f.key] = input.value;
        change();
      });
    }
    input.id = id;
    controls[f.key] = input;
    wrap.append(label, input);
    bar.append(wrap);
  });
  const clear = el('button', 'fbar__clear', 'Clear filters');
  clear.type = 'button';
  clear.addEventListener('click', () => {
    fields.forEach((f) => {
      if (f.sticky) return;
      state[f.key] = defaults[f.key] ?? '';
    });
    sync();
    change();
  });
  const count = el('p', 'fbar__count');
  count.setAttribute('aria-live', 'polite');
  box.replaceChildren(bar, el('div', 'fbar__foot'));
  box.lastChild.append(count, clear);

  const active = () => fields.some((f) => !f.sticky && (state[f.key] || '') !== (defaults[f.key] ?? ''));
  function sync() {
    fields.forEach((f) => {
      controls[f.key].value = state[f.key] ?? '';
    });
    clear.hidden = !active();
  }
  function change() {
    clear.hidden = !active();
    writeState(state, defaults);
    onChange(state);
  }
  // A value from the address that is not one of the choices (an old or mistyped link) falls back to the default
  fields.forEach((f) => {
    if (f.options && !f.options.some(([v]) => v === state[f.key])) state[f.key] = defaults[f.key] ?? '';
  });
  sync();
  return {
    sync,
    foot: box.lastChild,
    // The count is only worth saying once a filter narrows the list ("Showing 3 of 8"); unfiltered it repeats the page
    setCount(shown, total, noun = '') {
      count.textContent = total && active() ? `Showing ${shown} of ${total}${noun ? ` ${noun}` : ''}` : '';
    },
  };
}

// One sentence; the bar's own "Clear filters" button sits directly above it, so there is only one
export const noMatch = (text = 'Nothing matches those filters. Use Clear filters above to see everything again.') => emptyState(text);

// ---------- Certificates ----------
const certKey = (c) => String(c).trim().replace(/\s+/g, ' ').toLowerCase();
// [{ name, holders: [student...] }] with the most common spelling as the display name
export function aggregateCertificates(students) {
  const map = new Map();
  students.forEach((s) => {
    const seen = new Set();
    (s.certifications || []).forEach((raw) => {
      const key = certKey(raw);
      if (!key || seen.has(key)) return;
      seen.add(key);
      if (!map.has(key)) map.set(key, { spellings: new Map(), holders: [] });
      const e = map.get(key);
      const name = String(raw).trim().replace(/\s+/g, ' ');
      e.spellings.set(name, (e.spellings.get(name) || 0) + 1);
      e.holders.push(s);
    });
  });
  return [...map.values()].map((e) => ({
    name: [...e.spellings.entries()].sort((a, b) => b[1] - a[1])[0][0],
    holders: e.holders,
  }));
}

// A result's members as a { id, full_name, batch } list
export const memberStudents = (a) => (a.members || []).map((m) => m.student && { ...m.student, role: m.role }).filter(Boolean);

// Best (lowest) numeric place first, results without a place last, then newest
export const byBestPlace = (a, b) => (a.position ?? 1e9) - (b.position ?? 1e9) || String(b.achieved_on || '').localeCompare(String(a.achieved_on || ''));
export const byNewest = (a, b) => String(b.achieved_on || '').localeCompare(String(a.achieved_on || ''));

export { groupLabel };

// The four result categories. `count` turns the get_hope_stats numbers into a live line ('' when there is nothing yet).
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const CATEGORIES = {
  'competitive-programming': {
    name: 'Competitive programming',
    lead: 'Contest results from HOPE students, and the ratings of everyone who competes on LeetCode, Codeforces and CodeChef.',
    blurb: 'Contest results and a ratings leaderboard.',
    count: (s) => (s?.contest_results ? plural(s.contest_results, 'contest result', 'contest results') : ''),
  },
  placements: {
    name: 'Placements',
    lead: 'Where HOPE students have been placed or are working, with the highest packages and the companies that hired them.',
    blurb: 'Who was placed, where and at what package.',
    count: (s) => (s?.placed ? `${plural(s.placed, 'student', 'students')} placed or working` : ''),
  },
  hackathons: {
    name: 'Hackathons',
    lead: 'Hackathons that HOPE teams have taken part in, with the result, the team and the people on it.',
    blurb: 'Hackathon results with their teams.',
    count: (s) => (s?.hackathons ? `${plural(s.hackathons, 'hackathon', 'hackathons')}${s.hackathon_wins ? `, ${plural(s.hackathon_wins, 'win', 'wins')}` : ''}` : ''),
  },
  certifications: {
    name: 'Certifications',
    lead: 'The certificates HOPE students have earned, and who holds each one.',
    blurb: 'Certificates earned, and who holds them.',
    count: (s) => (s?.certifications ? `${plural(s.certifications, 'certification', 'certifications')} earned` : ''),
  },
};
