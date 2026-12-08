// Pieces shared by the four category pages.
import { el } from '../render.js';
import { settle } from '../data.js';

// Waits for a request, then calls draw(rows). A slow answer shows a written note and draws when it arrives.
export async function load(box, request, draw, what = 'Results') {
  const { value, timedOut } = await settle(request, 10000);
  if (!timedOut) return draw(value);
  box.replaceChildren(el('p', 'empty', `${what} are taking longer than usual to load. They will appear here as soon as they arrive.`));
  return request.then((late) => late && draw(late));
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
