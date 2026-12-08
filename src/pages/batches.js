// /batches/: every published passing-out year with its two groups, grouped into "In training" and "Passed out".
import { initInner, batchCard, CHEVRON } from './inner.js';
import { getBatches, yearsFrom, getBatchStats, settle, failureCount, TRACKS, batchHref, isInTraining, formatDate } from '../lib/data.js';
import { emptyState, el, slowState, skeleton } from '../lib/render.js';

const box = document.querySelector('.years');
const notice = document.querySelector('.notice');

const countLine = (stats) =>
  stats?.students
    ? `${stats.students} ${stats.students === 1 ? 'student' : 'students'}${stats.placed ? `, ${stats.placed} placed or working` : ''}`
    : 'No students listed yet';

// One group of a year: name, dates, description, counts and an open link
function groupBlock(year, batch, stats) {
  const a = el('a', 'ygroup');
  a.href = batchHref(batch);
  a.append(el('h4', 'ygroup__name', TRACKS[batch.track]));
  const when = [formatDate(batch.starts_on), formatDate(batch.ends_on)].filter(Boolean).join(' to ');
  if (when) a.append(el('p', 'ygroup__dates', when));
  if (batch.description) a.append(el('p', 'ygroup__desc', batch.description));
  a.append(el('p', 'ygroup__meta', countLine(stats)));
  const go = el('span', 'ygroup__go', `Open ${year} ${TRACKS[batch.track]}`);
  go.insertAdjacentHTML('beforeend', CHEVRON);
  a.append(go);
  return a;
}

function yearRow({ year, groups, status }, stats) {
  const row = el('article', 'yrow');
  const lead = el('div', 'yrow__lead');
  const h = el('h3', 'yrow__year');
  const link = el('a', '', String(year));
  link.href = `/batches/${year}/`;
  h.append(link);
  lead.append(h, el('p', 'yrow__status', status));
  const body = el('div', 'yrow__groups');
  Object.keys(TRACKS).forEach((track) => {
    const batch = groups.find((g) => g.track === track);
    body.append(batch ? groupBlock(year, batch, stats[batch.id]) : el('p', 'ygroup ygroup--missing', `${TRACKS[track]} for ${year} has not been published yet.`));
  });
  row.append(lead, body);
  return row;
}

function section(title, years, stats) {
  const sec = el('section', 'ysec');
  const h = el('h2', 'ysec__title', title);
  sec.append(h, ...years.map((y) => yearRow(y, stats)));
  return sec;
}

// Old links like /batches/?b=elite jump to the year page, keeping the tab and student
function legacyRedirect(batches) {
  const params = new URLSearchParams(location.search);
  const wanted = params.get('b');
  if (!wanted) return;
  const batch = batches.find((b) => b.slug === wanted.toLowerCase());
  if (batch) {
    location.replace(batchHref(batch, { tab: params.get('tab'), student: params.get('student') }));
    return true;
  }
  notice.textContent = `There is no batch called ${wanted}.`;
  notice.hidden = false;
}

function draw(batches, stats) {
  const years = yearsFrom(batches);
  const loose = batches.filter((b) => !b.year || !TRACKS[b.track]);
  const parts = [];
  const training = years.filter((y) => isInTraining(y.year));
  const passed = years.filter((y) => !isInTraining(y.year));
  if (training.length) parts.push(section('In training', training, stats));
  if (passed.length) parts.push(section('Passed out', passed, stats));
  if (!parts.length && !loose.length) parts.push(emptyState('No batches have been listed yet.'));
  box.replaceChildren(...parts);
  box.removeAttribute('aria-busy');
  box.classList.add('is-ready');
  if (loose.length) {
    const others = document.querySelector('.others');
    others.querySelector('.bcards').replaceChildren(...loose.map((b) => batchCard(b, stats[b.id])));
    others.hidden = false;
  }
}

let attempt = 0;
async function start() {
  const mine = ++attempt;
  box.replaceChildren(skeleton('batches', 'rows', 4));
  const failedBefore = failureCount();
  const request = getBatches();
  const statsRequest = getBatchStats();
  const { value: batches, timedOut } = await settle(request, 4000);
  if (mine !== attempt) return;
  const failed = failureCount() > failedBefore && (timedOut || !batches?.length);
  if (timedOut || failed) {
    box.replaceChildren(slowState(failed ? 'Batches could not be loaded. Check your connection and try again.' : 'Batches are taking longer than usual to load. They will appear here as soon as they arrive.', () => {
      start();
    }));
    box.removeAttribute('aria-busy');
    request.then(async (late) => {
      if (mine !== attempt) return;
      if (late.length) draw(late, await statsRequest);
      else if (failureCount() > failedBefore) box.replaceChildren(slowState('Batches could not be loaded. Check your connection and try again.', start));
    });
    return;
  }
  if (legacyRedirect(batches)) return;
  const { value: stats } = await settle(statsRequest, 4000);
  draw(batches, stats || {});
  // Counts that arrive after the timeout fill in on their own
  if (!stats) statsRequest.then((late) => Object.keys(late).length && draw(batches, late));
}

initInner();
start();
