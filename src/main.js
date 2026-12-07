import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/chrome.css';
import './styles/sections.css';

import { fillAllFrames, setSiteMedia } from './frames.js';
import { getSiteMedia, getMentors, getEvents, getCompanies, getBatches, getBatchStats, getFeatured, getTeam, getStats, withTimeout } from './lib/data.js';
import { el, emptyState, mentorCard, placementCard, teamCard } from './lib/render.js';
import { reveal, setupFaq } from './modules/reveal.js';
import { setupEventDeck } from './modules/events.js';
import { setupChrome } from './modules/chrome.js';

function renderMentors(mentors) {
  const grid = document.querySelector('.mentors__grid');
  if (!mentors.length) {
    grid.replaceWith(emptyState('The mentors assigned by the college will be listed here.'));
    return;
  }
  mentors.forEach((m) => grid.append(mentorCard(m)));
  grid.style.minHeight = '0';
}

// The two batch panels show the first two batches with live counts
function renderBatches(batches, stats) {
  const panels = document.querySelectorAll('.split__panel');
  panels.forEach((panel, i) => {
    const b = batches[i];
    if (!b) return panel.remove();
    const st = stats[b.id] || { students: 0, placed: 0 };
    panel.querySelector('.split__name').textContent = b.name;
    panel.querySelector('.split__desc').textContent = b.description || 'Selected by the college and trained together, week after week, in the lab.';
    panel.querySelector('.split__meta').textContent = st.students
      ? `${st.students} ${st.students === 1 ? 'student' : 'students'}${st.placed ? `, ${st.placed} placed or working` : ''}`
      : 'Students will be listed soon.';
    panel.querySelector('.split__go').textContent = st.students ? `See all ${st.students} students` : 'See the batch';
    panel.href = `/batches/${b.slug}/`;
  });
  if (!batches.length) {
    document.querySelector('.split__grid').replaceWith(emptyState('Batches will appear here once they are added.'));
  }
}

// One sentence under the hero, written from the live records; hidden when they are empty
function renderHeroFact(stats, batches) {
  const p = document.querySelector('.hero__fact');
  const students = Number(stats?.students) || 0;
  const placed = Number(stats?.placed) || 0;
  const companies = Number(stats?.companies) || 0;
  if (!students) return p.remove();
  const num = (n) => el('strong', '', String(n));
  const parts = [num(students), batches.length ? ` students have trained in ${batches.length === 1 ? 'one batch' : `${batches.length} batches`}` : ' students have trained with HOPE'];
  if (placed) parts.push(', and ', num(placed), ' are placed or working');
  if (placed && companies) parts.push(' at ', num(companies), companies === 1 ? ' company' : ' companies');
  p.replaceChildren(...parts.map((x) => (typeof x === 'string' ? document.createTextNode(x) : x)), '.');
  p.classList.remove('is-pending');
}

function renderPlacements(featured) {
  const wall = document.querySelector('.placements__wall');
  if (!featured.length) {
    wall.replaceWith(emptyState('Top placements will be shown here as HOPE students receive their offers.'));
    return;
  }
  // Show whole rows only (6 fills two rows of three, 3 fills one), so the wall never ends in a lone card
  const shown = featured.length >= 6 ? 6 : featured.length >= 3 ? 3 : featured.length;
  featured.slice(0, shown).forEach((s) => wall.append(placementCard(s)));
  wall.style.minHeight = '0';
}

function renderTeam(team) {
  const grid = document.querySelector('.team__grid');
  // Visitors shouldn't see a section that only says "coming soon"; it appears once an admin opts in
  if (!team.length) {
    document.getElementById('team')?.remove();
    return;
  }
  team.forEach((a) => grid.append(teamCard(a)));
}

// HOPE in numbers: final values straight into the page
function renderStats(stats) {
  document.querySelectorAll('[data-num]').forEach((dd) => {
    const v = stats?.[dd.dataset.num];
    const n = v == null ? null : Number(v);
    dd.textContent = n == null || (n === 0 && dd.dataset.suffix) ? '-' : `${n}${dd.dataset.suffix || ''}`;
  });
}

function renderCompanies(companies) {
  if (!companies.length) return;
  const section = document.querySelector('.alumni');
  const list = section.querySelector('.marquee__list');
  companies.forEach((name) => list.append(el('li', 'company', name)));
  section.hidden = false;
}

// Fetch the content, then build everything that depends on it
async function buildPage() {
  const [media, mentors, events, companies, batches, stats, featured, team, numbers] = await Promise.all([
    withTimeout(getSiteMedia(), {}),
    withTimeout(getMentors(), []),
    withTimeout(getEvents(), []),
    withTimeout(getCompanies(), []),
    withTimeout(getBatches(), []),
    withTimeout(getBatchStats(), {}),
    withTimeout(getFeatured(), []),
    withTimeout(getTeam(), []),
    withTimeout(getStats(), null),
  ]);
  setSiteMedia(media);
  renderBatches(batches, stats);
  renderPlacements(featured);
  renderTeam(team);
  renderStats(numbers);
  renderHeroFact(numbers, batches);
  renderMentors(mentors);
  setupEventDeck(events);
  renderCompanies(companies);
  fillAllFrames();
}

async function boot() {
  setupChrome();
  setupFaq();
  await buildPage();
  reveal('main section:not(.hero) h2');
  reveal('.stats--home .stat', { stagger: 0.05 });
  reveal('.tracks__list .track', { stagger: 0.05 });
  reveal('.split__panel', { stagger: 0.05 });
  reveal('.placements__wall > li', { stagger: 0.05 });
  reveal('.mentors__grid > li', { stagger: 0.05 });
  reveal('.team__grid > li', { stagger: 0.05 });
  reveal('.faq__item');

  // A section link from another page (e.g. /#mentors): content above may have changed height, so land again
  const id = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : '';
  document.getElementById(id)?.scrollIntoView({ block: 'start' });
}

boot();
