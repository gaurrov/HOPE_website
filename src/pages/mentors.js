// /mentors/ (stub; the mentor list moves here from the home page in a later round).
import { initInner } from './inner.js';
import { emptyState } from '../lib/render.js';

initInner();
document.querySelector('.stub-body').append(emptyState('The mentors assigned by the college will be listed here.'));
