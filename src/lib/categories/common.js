// Pieces shared by the four category pages.
import { el, slowState } from '../render.js';
import { settle } from '../data.js';

// Waits for a request (pass a function so Retry can ask again), then calls draw(rows).
// After 4 seconds a written note with a Retry button appears; the answer still draws when it arrives.
const attempts = new WeakMap();
export async function load(box, makeRequest, draw, what = 'Results') {
  const mine = (attempts.get(box) || 0) + 1;
  attempts.set(box, mine);
  const current = () => attempts.get(box) === mine;
  const request = typeof makeRequest === 'function' ? makeRequest() : makeRequest;
  box.replaceChildren(el('p', 'loading', `Loading ${what.toLowerCase()}`));
  const { value, timedOut } = await settle(request, 4000);
  if (!current()) return;
  if (!timedOut) return draw(value);
  box.replaceChildren(
    slowState(`${what} are taking longer than usual to load. They will appear here as soon as they arrive.`, typeof makeRequest === 'function' ? () => load(box, makeRequest, draw, what) : undefined),
  );
  return request.then((late) => current() && late && draw(late));
}

export function section(title, id) {
  const sec = el('section', 'csec');
  sec.setAttribute('aria-labelledby', id);
  const h = el('h2', 'csec__title', title);
  h.id = id;
  sec.append(h);
  return sec;
}

// dl.stats from [[label, value]]; entries with an empty value are left out
export function statsList(items) {
  const dl = el('dl', 'stats stats--cat');
  items
    .filter(([, v]) => v !== '' && v != null && v !== 0)
    .forEach(([label, v]) => {
      const d = el('div', 'stat');
      d.append(el('dt', '', label), el('dd', '', String(v)));
      dl.append(d);
    });
  return dl.children.length ? dl : null;
}

export const rowYearGroup = (batch) => (batch?.year ? [batch.year, batch.track] : []);
