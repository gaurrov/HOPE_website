// /achievements/<category>/ (stub: header, sub-navigation and a written state; the data pages arrive in a later round).
import { initInner } from './inner.js';
import { emptyState, el } from '../lib/render.js';

const CATEGORIES = {
  'competitive-programming': { name: 'Competitive programming', lead: 'Contest results and ratings from HOPE students.' },
  placements: { name: 'Placements', lead: 'Where HOPE students have been placed or are working.' },
  hackathons: { name: 'Hackathons', lead: 'Hackathon results from HOPE teams.' },
  certifications: { name: 'Certifications', lead: 'Certificates earned by HOPE students.' },
};

initInner();

const slug = decodeURIComponent(location.pathname.match(/^\/achievements\/([^/]+)\/?$/)?.[1] || '').toLowerCase();
const category = Object.hasOwn(CATEGORIES, slug) ? CATEGORIES[slug] : null;
const title = document.querySelector('.page__title');
const body = document.querySelector('.stub-body');
const nav = document.querySelector('.catnav');

Object.entries(CATEGORIES).forEach(([key, c]) => {
  const a = el('a', '', c.name);
  a.href = `/achievements/${key}/`;
  if (key === slug) a.setAttribute('aria-current', 'page');
  nav.append(a);
});

if (category) {
  title.textContent = category.name;
  document.title = `${category.name} | HOPE`;
  document.querySelector('.page__lead').textContent = category.lead;
  body.append(emptyState('Nothing to show here yet.'));
} else {
  title.textContent = 'No such category';
  document.title = 'Achievements not found | HOPE';
  document.querySelector('.page__lead').textContent = 'There is no achievements page at this address. Pick one of the categories above.';
}
