// /achievements/<category>/: one template for the four category pages (see lib/categories/*).
import { initInner } from './inner.js';
import '../styles/achievements.css';
import { el } from '../lib/render.js';
import { settle, getAllStudents } from '../lib/data.js';
import { openProfile } from '../lib/people.js';
import { CATEGORIES } from '../lib/achievements.js';

const VIEWS = {
  'competitive-programming': () => import('../lib/categories/competitive.js'),
  placements: () => import('../lib/categories/placements.js'),
  hackathons: () => import('../lib/categories/hackathons.js'),
  certifications: () => import('../lib/categories/certifications.js'),
};

initInner();

const slug = decodeURIComponent(location.pathname.match(/^\/achievements\/([^/]+)\/?$/)?.[1] || '').toLowerCase();
const category = Object.hasOwn(CATEGORIES, slug) ? CATEGORIES[slug] : null;
const title = document.querySelector('.page__title');
const body = document.querySelector('.cat-body');
const nav = document.querySelector('.catnav');

Object.entries(CATEGORIES).forEach(([key, c]) => {
  const a = el('a', '', c.name);
  a.href = `/achievements/${key}/`;
  if (key === slug) a.setAttribute('aria-current', 'page');
  nav.append(a);
});

// Opens a student's profile from any list; looks the full record up in the shared student list
async function openStudent(id) {
  const { value } = await settle(getAllStudents(), 8000);
  const s = value?.find((x) => x.id === id);
  if (s) openProfile(s);
}

async function start() {
  if (!category) {
    title.textContent = 'No such category';
    document.title = 'Achievements not found | HOPE';
    document.querySelector('.page__lead').textContent = 'There is no achievements page at this address. Pick one of the categories above.';
    body.remove();
    return;
  }
  title.textContent = category.name;
  document.title = `${category.name} | HOPE`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', category.lead);
  document.querySelector('.page__lead').textContent = category.lead;
  try {
    const view = await VIEWS[slug]();
    await view.render(body, { openStudent });
  } catch (error) {
    console.error(error);
    body.replaceChildren(el('p', 'empty', 'This page could not be loaded. Reload to try again.'));
  }
  body.removeAttribute('aria-busy');
  const deep = new URLSearchParams(location.search).get('student');
  if (deep) openStudent(deep);
}

start();
