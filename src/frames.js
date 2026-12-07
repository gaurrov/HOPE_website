import { photos } from './photos.js';
import { mediaUrl } from './lib/supabase.js';

const base = import.meta.env.BASE_URL;

// Photos uploaded by admins (Site photos tab) win over files listed in photos.js
let siteMedia = {};
export function setSiteMedia(map) {
  siteMedia = map || {};
}

export function photoUrl(slot) {
  if (siteMedia[slot]) return mediaUrl(siteMedia[slot]);
  const file = photos[slot];
  if (!file) return '';
  if (file.startsWith('http://') || file.startsWith('https://') || file.startsWith('/') || file.startsWith('data:')) {
    return file;
  }
  return `${base}photos/${file}`;
}

// Fill one [data-photo] or [data-src] element with its image, or with a labelled placeholder.
export function fillFrame(el) {
  if (el.dataset.filled) return;
  el.dataset.filled = '1';
  el.classList.add('frame');

  const slot = el.dataset.photo;
  const real = el.dataset.src || (slot ? photoUrl(slot) : '');
  const src = real || (el.dataset.fallback ? base + el.dataset.fallback : '');

  if (src) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = el.dataset.alt || '';
    img.decoding = 'async';
    if (!el.closest('.hero')) img.loading = 'lazy';
    // A missing file falls back to the same placeholder as a record with no photo, never a blank box
    img.onerror = () => {
      img.remove();
      el.classList.remove('has-photo');
      placeholder(el);
    };
    el.prepend(img);
    if (real) el.classList.add('has-photo');
    return;
  }
  placeholder(el);
}

function placeholder(el) {
  // Site slots with no image take no space; record frames keep a neutral block (with initials for people)
  if (!el.dataset.recordFrame) {
    el.hidden = true;
    el.classList.add('frame--empty');
    return;
  }
  const ph = document.createElement('span');
  ph.className = 'frame__ph';
  if (el.dataset.initials) {
    const text = document.createElement('span');
    text.className = 'frame__initials';
    text.textContent = el.dataset.initials;
    ph.append(text);
    el.classList.add('frame--person');
  }
  el.append(ph);
}

export function fillAllFrames(root = document) {
  root.querySelectorAll('[data-photo], [data-src]').forEach(fillFrame);
}

// Frame for a database record's photo (student, mentor, event poster)
export function recordFrame({ path, alt, className = '', initialsOf = '' }) {
  const el = document.createElement('div');
  el.className = className;
  el.dataset.recordFrame = '1';
  el.dataset.alt = alt || '';
  if (initialsOf) el.dataset.initials = initials(initialsOf);
  const src = mediaUrl(path);
  if (src) el.dataset.src = src;
  fillFrame(el);
  return el;
}

// "Priya Lakshmi" → "PL"; titles like "Dr." are skipped
export function initials(name) {
  const parts = String(name).replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, '').split(/\s+/).filter((p) => /^[A-Za-z]/.test(p));
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase();
}
