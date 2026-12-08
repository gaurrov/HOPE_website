// Shared setup for inner pages (batches, alumni, companies): styles and the shared chrome.
import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/components.css';
import '../styles/chrome.css';
import '../styles/pages.css';

import { setupChrome } from '../modules/chrome.js';
import { formatDate, batchHref } from '../lib/data.js';

export const isLite = () => document.documentElement.classList.contains('lite');

export function initInner() {
  setupChrome();
}

// Chip row; returns a function to mark the active chip
export function renderChips(box, items, onPick) {
  const buttons = items.map((item) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = item.label;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => onPick(item.value));
    return b;
  });
  box.replaceChildren(...buttons);
  return (value) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(items[i].value === value)));
}

export const CHEVRON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Link card for one batch: name, dates, description, counts and an open link.
// Used on /batches/ and in "Other batches" on each batch page.
export function batchCard(batch, stats = { students: 0, placed: 0 }) {
  const a = document.createElement('a');
  a.className = 'bcard';
  a.href = batchHref(batch);
  const add = (tag, cls, text) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (text) n.textContent = text;
    a.append(n);
    return n;
  };
  add('h2', 'bcard__name', batch.name);
  const when = [formatDate(batch.starts_on), formatDate(batch.ends_on)].filter(Boolean).join(' to ');
  if (when) add('p', 'bcard__dates', when);
  if (batch.description) add('p', 'bcard__desc', batch.description);
  add(
    'p',
    'bcard__meta',
    stats?.students
      ? `${stats.students} ${stats.students === 1 ? 'student' : 'students'}${stats.placed ? `, ${stats.placed} placed or working` : ''}`
      : 'Students will be listed soon.',
  );
  const go = add('span', 'bcard__go', `Open ${batch.name}`);
  go.insertAdjacentHTML('beforeend', CHEVRON);
  return a;
}
