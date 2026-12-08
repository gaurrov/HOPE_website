// /events/: coming up and past events, the details panel and "Add to calendar".
import { initInner } from './inner.js';
import '../styles/people-events.css';
import { getEvents } from '../lib/data.js';
import { setupEventDeck } from '../modules/events.js';
import { fillAllFrames } from '../frames.js';
import { load } from '../lib/categories/common.js';

const status = document.querySelector('.events-status');
const section = document.querySelector('.events');

function draw(events) {
  status.hidden = true;
  section.hidden = false;
  setupEventDeck(events);
  fillAllFrames();
}

initInner();
load(status, getEvents, draw, 'Events', { kind: 'deck', count: 3 });
