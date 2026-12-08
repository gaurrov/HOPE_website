// Builders for contest and hackathon results. Text goes in via textContent, never innerHTML.
import { el, safeUrl, emptyState } from './render.js';
import { formatDate } from './data.js';

// Ruled list of results. `openStudent(id)` opens a member's profile when the student is known.
export function achievementList(box, rows, openStudent, emptyText = 'Results for this group will be shown here.') {
  if (!rows.length) {
    box.replaceChildren(emptyState(emptyText));
    return;
  }
  const list = el('ul', 'results');
  rows.forEach((a) => {
    const li = el('li', 'result');
    const head = el('div', 'result__head');
    head.append(el('h3', 'result__title', a.title), el('p', 'result__outcome', a.result));
    const meta = [a.organiser, formatDate(a.achieved_on), a.team_name].filter(Boolean).join(' \u00b7 ');
    li.append(head);
    if (meta) li.append(el('p', 'result__meta', meta));
    if (a.summary) li.append(el('p', 'result__summary', a.summary));
    if (a.members?.length) {
      const people = el('ul', 'result__people');
      people.setAttribute('aria-label', 'Team');
      a.members.forEach((m) => {
        if (!m.student) return;
        const item = el('li');
        const b = el('button', 'result__person', m.student.full_name);
        b.type = 'button';
        b.addEventListener('click', () => openStudent?.(m.student.id));
        item.append(b);
        if (m.role) item.append(el('span', 'result__role', ` (${m.role})`));
        people.append(item);
      });
      li.append(people);
    }
    const link = a.url && safeUrl(a.url);
    if (link) {
      const x = el('a', 'result__link', 'Read more');
      x.href = link;
      x.target = '_blank';
      x.rel = 'noopener';
      li.append(x);
    }
    list.append(li);
  });
  box.replaceChildren(list);
}
