// /achievements/: the four result categories with live counts, featured results and a link to the globe.
import { initInner, CHEVRON } from './inner.js';
import '../styles/achievements.css';
import { getStats, getFeaturedAchievements, settle, formatDate, failureCount } from '../lib/data.js';
import { el, slowState, skeleton } from '../lib/render.js';
import { CATEGORIES } from '../lib/achievements.js';

const list = document.querySelector('.acat');

function draw(stats) {
  const rows = Object.entries(CATEGORIES).map(([slug, c], i) => {
    const li = el('li', 'acat__row');
    const head = el('div', 'acat__head');
    head.append(el('span', 'acat__no', String(i + 1).padStart(2, '0')));
    const h = el('h2', 'acat__name');
    const a = el('a', '', c.name);
    a.href = `/achievements/${slug}/`;
    h.append(a);
    head.append(h);
    const count = c.count(stats);
    const body = el('div', 'acat__body');
    body.append(el('p', 'acat__desc', c.blurb), el('p', count ? 'acat__count' : 'acat__count acat__count--none', count || 'No results recorded yet.'));
    const go = el('a', 'acat__go', `Open ${c.name.toLowerCase()}`);
    go.href = `/achievements/${slug}/`;
    go.insertAdjacentHTML('beforeend', CHEVRON);
    li.append(head, body, go);
    return li;
  });
  list.replaceChildren(...rows);
  list.removeAttribute('aria-busy');
}

function drawFeatured(rows) {
  const box = document.querySelector('.featured');
  if (!rows.length) return;
  const wrap = box.querySelector('.featured__list');
  wrap.replaceChildren(
    ...rows.map((a) => {
      const art = el('article', 'fres');
      const cat = a.category === 'hackathon' ? 'hackathons' : 'competitive-programming';
      const t = el('h3', 'fres__title');
      const link = el('a', '', a.title);
      link.href = `/achievements/${cat}/`;
      t.append(link);
      art.append(t, el('p', `fres__result${a.position && a.position <= 3 ? ' fres__result--podium' : ''}`, a.result));
      const meta = [a.organiser, formatDate(a.achieved_on), a.team_name].filter(Boolean).join(' \u00b7 ');
      if (meta) art.append(el('p', 'fres__meta', meta));
      const people = (a.members || []).map((m) => m.student?.full_name).filter(Boolean);
      if (people.length) art.append(el('p', 'fres__people', people.join(', ')));
      return art;
    }),
  );
  box.hidden = false;
}

const showSkeleton = () => {
  const li = el('li', 'skel-row');
  li.append(skeleton('results', 'rows', Object.keys(CATEGORIES).length));
  list.replaceChildren(li);
};

let attempt = 0;
async function start() {
  const mine = ++attempt;
  showSkeleton();
  const failedBefore = failureCount();
  const request = getStats();
  const featuredRequest = getFeaturedAchievements(4);
  const { value, timedOut } = await settle(request, 4000);
  if (mine !== attempt) return;
  const failed = () => failureCount() > failedBefore;
  if (timedOut || (failed() && (!value || !Object.keys(value).length))) {
    const note = (text) => {
      const li = el('li');
      li.append(slowState(text, start));
      list.replaceChildren(li);
    };
    const couldNot = 'Results could not be loaded. Check your connection and try again.';
    note(failed() ? couldNot : 'Results are taking longer than usual to load. They will appear here as soon as they arrive.');
    list.removeAttribute('aria-busy');
    request.then((late) => {
      if (mine !== attempt) return;
      if (late && Object.keys(late).length) draw(late);
      else if (failed()) note(couldNot);
    });
  } else draw(value);
  const { value: featured } = await settle(featuredRequest, 8000);
  if (featured) drawFeatured(featured);
  else featuredRequest.then(drawFeatured);
}

initInner();
start();
