// /events/ (stub; the event deck moves here from the home page in a later round).
import { initInner } from './inner.js';
import { emptyState } from '../lib/render.js';

initInner();
document.querySelector('.stub-body').append(emptyState('Events will be listed here as they are announced.'));
