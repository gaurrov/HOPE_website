// Pieces shared by the four category pages.
import { el, slowState, skeleton } from '../render.js';
import { settle, failureCount } from '../data.js';

// Waits for a request (pass a function so Retry can ask again), then calls draw(rows).
// While it waits, a skeleton of `shape` ({ kind, count }) holds roughly the final height; an answer already
// in the session cache draws at once. After 4 seconds a written note with a Retry button appears and the
// answer still draws when it arrives. A read that errored says "could not be loaded" instead.
const attempts = new WeakMap();
const isEmpty = (v) => v == null || (Array.isArray(v) ? v.length === 0 || v.every(isEmpty) : typeof v === 'object' && Object.keys(v).length === 0);
export async function load(box, makeRequest, draw, what = 'Results', shape = {}) {
  const mine = (attempts.get(box) || 0) + 1;
  attempts.set(box, mine);
  const current = () => attempts.get(box) === mine;
  const failedBefore = failureCount();
  const request = typeof makeRequest === 'function' ? makeRequest() : makeRequest;
  box.replaceChildren(skeleton(what, shape.kind, shape.count));
  const { value, timedOut } = await settle(request, 4000);
  if (!current()) return;
  const failed = () => failureCount() > failedBefore;
  if (!timedOut && !(failed() && isEmpty(value))) return draw(value);
  const retry = typeof makeRequest === 'function' ? () => load(box, makeRequest, draw, what, shape) : undefined;
  const note = (text) => box.replaceChildren(slowState(text, retry));
  const couldNot = `${what} could not be loaded. Check your connection and try again.`;
  note(failed() ? couldNot : `${what} are taking longer than usual to load. They will appear here as soon as they arrive.`);
  // A request that is still running when the note appears may turn out to have failed: say so then
  return request.then((late) => {
    if (!current()) return;
    if (!isEmpty(late)) draw(late);
    else if (failed()) note(couldNot);
  });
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
