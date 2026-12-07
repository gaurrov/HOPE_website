// One batch's own page: /batches/<slug>/ (e.g. /batches/elite/). The slug comes from the address.
import { initInner, batchCard } from './inner.js';
import { getBatches, getBatchStats, getStudents, getProjects, formatDate, withTimeout } from '../lib/data.js';
import { emptyState } from '../lib/render.js';
import { peopleBrowser, projectCards, placementsBoard } from '../lib/people.js';

const title = document.querySelector('.page__title');
const dates = document.querySelector('.bhero__dates');
const desc = document.querySelector('.bhero__desc');
const tabs = [...document.querySelectorAll('.ptab')];
const panels = {
  students: document.getElementById('panel-students'),
  projects: document.getElementById('panel-projects'),
  placements: document.getElementById('panel-placements'),
};

const params = new URLSearchParams(location.search);
const slug = location.pathname.match(/^\/batches\/([^/]+)\/?$/)?.[1];
const wanted = slug && slug !== 'view' ? decodeURIComponent(slug).toLowerCase() : params.get('b');

// Write the final figure (or a dash when there is none)
function setStat(name, value) {
  const dd = document.querySelector(`[data-stat="${name}"]`);
  dd.textContent = value == null ? '-' : `${value}${dd.dataset.suffix || ''}`;
}

function showTab(name) {
  tabs.forEach((t) => {
    const on = t.dataset.tab === name;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    panels[t.dataset.tab].hidden = !on;
  });
  const url = new URL(location.href);
  if (name === 'students') url.searchParams.delete('tab');
  else url.searchParams.set('tab', name);
  history.replaceState(null, '', url);
}

function notFound(batches) {
  title.textContent = 'No batch here';
  document.title = 'Batch not found | HOPE';
  dates.textContent = batches.length ? 'There is no HOPE batch at this address. Pick one of the batches below.' : '';
  document.querySelector('.stats').hidden = true;
  desc.textContent = '';
  document.querySelector('.batch-body').hidden = true;
  return batches;
}

async function start() {
  const [batches, stats] = await Promise.all([withTimeout(getBatches(), []), withTimeout(getBatchStats(), {})]);
  const batch = batches.find((b) => b.slug === wanted);

  // The details were invisible (but laid out) until now, so filling them in moves nothing on screen
  const others = batch ? batches.filter((b) => b.id !== batch.id) : notFound(batches);
  if (batch) {
    title.textContent = batch.name;
    document.title = `${batch.name} | HOPE`;
    dates.textContent = [formatDate(batch.starts_on), formatDate(batch.ends_on)].filter(Boolean).join(' to ');
    desc.textContent = batch.description || '';
  }
  if (!batch && !others.length) {
    document.querySelector('.page__title').after(emptyState('Batches will appear here once they are added.'));
  }
  document.querySelectorAll('.is-pending').forEach((n) => n.classList.remove('is-pending'));
  // "Other batches" is unhidden last so it doesn't jump down while the students load
  const showOthers = () => {
    if (!others.length) return;
    const box = document.querySelector('.others');
    if (!batch) box.querySelector('.others__title').textContent = 'HOPE batches';
    box.querySelector('.bcards').replaceChildren(...others.map((b) => batchCard(b, stats[b.id])));
    box.hidden = false;
  };
  if (!batch) return showOthers();

  tabs.forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));
  document.querySelector('.ptabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    const to = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    to.focus();
    showTab(to.dataset.tab);
  });

  document.querySelectorAll('[data-stat]').forEach((dd) => (dd.textContent = '...'));
  const [students, projects] = await Promise.all([withTimeout(getStudents(batch.id), []), withTimeout(getProjects(batch.id), [])]);
  const placed = students.filter((s) => s.company);
  const top = Math.max(...placed.map((s) => Number(s.package_lpa) || 0), 0);
  setStat('students', students.length);
  setStat('placed', placed.length);
  setStat('top', top || null);
  setStat('projects', projects.length);

  // With no students there is nothing to search: one sentence, no controls above it
  const browser = students.length ? peopleBrowser(panels.students, { emptyText: '' }) : null;
  if (browser) browser.set(students, projects);
  else panels.students.replaceChildren(emptyState('Students for this batch will be listed here soon.'));
  const openById = (id) => {
    const s = students.find((x) => x.id === id);
    if (s) browser?.open(s);
  };
  projectCards(panels.projects, projects, openById);
  placementsBoard(panels.placements, students, (s) => browser?.open(s));
  showTab(['projects', 'placements'].includes(params.get('tab')) ? params.get('tab') : 'students');
  showOthers();
}

initInner();
start();
