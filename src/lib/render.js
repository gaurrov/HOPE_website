// Card builders shared by the public pages. Text goes in via textContent, never innerHTML.
import { recordFrame } from '../frames.js';
import { employmentLine, formatPackage, groupLabel, resetData } from './data.js';

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null && text !== '') node.textContent = text;
  return node;
}

// Only follow links that are plain web addresses
export function safeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

export function emptyState(text) {
  return el('p', 'empty', text);
}

// "Taking longer than usual" with a Retry button. `onRetry` defaults to a clean reload of the page.
export function slowState(text, onRetry) {
  const box = el('div', 'slow');
  box.setAttribute('role', 'status');
  const b = el('button', 'btn btn--sm btn--ghost', 'Retry');
  b.type = 'button';
  b.addEventListener('click', () => {
    resetData();
    if (onRetry) onRetry();
    else location.reload();
  });
  box.append(el('p', '', text), b);
  return box;
}

// Placeholder blocks that hold roughly the final height while data loads. They are hidden from assistive
// technology; a visually hidden status says "Loading ..." instead. Static: no shimmer in any mode.
// kind: rows (ruled list rows), tiles (portrait tiles, like the top students), cards (people grid), deck (event cards)
const SKEL_PARTS = {
  rows: ['skel__title', 'skel__line', 'skel__line skel__line--short'],
  tiles: ['skel__photo skel__photo--tile', 'skel__title', 'skel__line skel__line--short'],
  cards: ['skel__photo skel__photo--card', 'skel__title', 'skel__line skel__line--short'],
  deck: ['skel__date', 'skel__title', 'skel__line skel__line--short', 'skel__photo skel__photo--deck'],
};
export function skeleton(label, kind = 'rows', count = 3) {
  const wrap = el('div', 'skel');
  wrap.append(Object.assign(el('p', 'sr-only', `Loading ${label.toLowerCase()}`), { role: 'status' }));
  const list = el('div', `skel__list skel__list--${kind}`);
  list.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const item = el('div', 'skel__item');
    SKEL_PARTS[kind].forEach((cls) => item.append(el('span', cls)));
    list.append(item);
  }
  wrap.append(list);
  return wrap;
}

export function mentorCard(m) {
  const li = el('li', 'mentor');
  li.append(
    recordFrame({ path: m.photo_path, alt: m.full_name, initialsOf: m.full_name }),
    el('p', 'mentor__name', m.full_name),
    el('p', 'mentor__role', [m.role, m.department].filter(Boolean).join(', ')),
  );
  if (m.teaches?.length) {
    const tags = el('ul', 'mentor__tags');
    tags.setAttribute('aria-label', 'Teaches');
    m.teaches.forEach((t) => tags.append(el('li', '', t)));
    li.append(tags);
  }
  return li;
}

// Student or alumni card: photo, name, optional batch, and where they are placed or working
export function personCard(s, { showBatch = false } = {}) {
  const li = el('li', 'person');
  li.append(recordFrame({ path: s.photo_path, alt: s.full_name, initialsOf: s.full_name }), el('p', 'person__name', s.full_name));
  if (showBatch && s.batch) li.append(el('p', 'person__batch', groupLabel(s.batch)));
  const job = employmentLine(s);
  if (job) li.append(el('p', 'person__job', job));
  return li;
}

// Top placements: portrait with the name, company, package and batch always visible below it
export function placementCard(s) {
  const li = el('li', 'placement');
  const frame = recordFrame({ path: s.photo_path, alt: '', className: 'placement__photo', initialsOf: s.full_name });
  const info = el('div', 'placement__info');
  info.append(el('p', 'placement__name', s.full_name));
  if (s.company) info.append(el('p', 'placement__company', s.company));
  const extra = [formatPackage(s.package_lpa), s.batch ? groupLabel(s.batch) : ''].filter(Boolean).join(', ');
  if (extra) info.append(el('p', 'placement__extra', extra));
  li.append(frame, info);
  return li;
}

// HOPE team member (admin shown on the site)
export function teamCard(a) {
  const li = el('li', 'member');
  li.append(
    recordFrame({ path: a.photo_path, alt: a.full_name, initialsOf: a.full_name }),
    el('p', 'member__name', a.full_name),
    el('p', 'member__role', a.designation || 'HOPE coordinator'),
  );
  return li;
}
