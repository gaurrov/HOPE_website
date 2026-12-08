// /mentors/: the mentors the college assigns to batches, and the HOPE team (admins who chose to appear).
import { initInner } from './inner.js';
import '../styles/people-events.css';
import { getMentors, getTeam } from '../lib/data.js';
import { el, emptyState, mentorCard, teamCard } from '../lib/render.js';
import { fillAllFrames } from '../frames.js';
import { load } from '../lib/categories/common.js';

const mentorsBox = document.querySelector('.mentors-body');
const teamSection = document.querySelector('.team');
const teamBox = document.querySelector('.team-body');

function drawMentors(mentors) {
  if (!mentors.length) {
    mentorsBox.replaceChildren(emptyState('No mentors have been listed yet.'));
    return;
  }
  const grid = el('ul', 'mentors__grid');
  mentors.forEach((m) => grid.append(mentorCard(m)));
  mentorsBox.replaceChildren(grid);
  fillAllFrames(mentorsBox);
}

function drawTeam(team) {
  // A section that only says "coming soon" is noise; it appears once an admin opts in
  if (!team.length) {
    teamSection.hidden = true;
    return;
  }
  const grid = el('ul', 'team__grid');
  team.forEach((a) => grid.append(teamCard(a)));
  teamBox.replaceChildren(grid);
  teamSection.hidden = false;
  fillAllFrames(teamBox);
}

initInner();
load(mentorsBox, getMentors, drawMentors, 'Mentors', { kind: 'cards', count: 4 });
load(teamBox, getTeam, drawTeam, 'The team', { count: 0 });
