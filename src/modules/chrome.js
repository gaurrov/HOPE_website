// Shared chrome on every public page: header state, the nav dropdowns, the mobile drawer, the lite toggle and the hidden admin entry.
import { getBatchYears, statusLabel, trackLabel, settle } from '../lib/data.js';

const root = document.documentElement;
const isLite = () => root.classList.contains('lite');
const DESKTOP = '(min-width: 1024px)';

export function setupChrome() {
  const head = document.querySelector('.site-head');
  const menu = document.getElementById('menu');
  const menuBtn = document.querySelector('.menu-btn');
  const panel = menu?.querySelector('.menu__panel');
  const inertTargets = () => [document.querySelector('main'), document.querySelector('.site-foot')].filter(Boolean);
  let hideTimer = 0;
  // Controls that can take focus right now: links inside collapsed accordions are skipped
  const trapStops = () => [...panel.querySelectorAll('button, a[href]')].filter((n) => n.getClientRects().length);

  function openMenu() {
    if (!menu || !menu.hidden) return;
    clearTimeout(hideTimer);
    menu.hidden = false;
    requestAnimationFrame(() => menu.classList.add('is-open'));
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.setAttribute('aria-label', 'Close menu');
    root.style.overflow = 'hidden';
    inertTargets().forEach((n) => (n.inert = true));
    (trapStops()[1] || trapStops()[0])?.focus({ preventScroll: true });
  }

  function closeMenu({ restoreFocus = true } = {}) {
    if (!menu || menu.hidden) return;
    menu.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Open menu');
    root.style.overflow = '';
    inertTargets().forEach((n) => (n.inert = false));
    const finish = () => (menu.hidden = true);
    if (isLite() || matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
    else hideTimer = setTimeout(finish, 200);
    if (restoreFocus) menuBtn.focus({ preventScroll: true });
  }

  if (menu && menuBtn) {
    menuBtn.addEventListener('click', () => (menu.hidden || !menu.classList.contains('is-open') ? openMenu() : closeMenu()));
    menu.addEventListener('click', (e) => {
      if (e.target.closest('[data-close], .menu__close, a')) closeMenu({ restoreFocus: !e.target.closest('a') });
    });
    addEventListener('keydown', (e) => {
      if (menu.hidden) return;
      if (e.key === 'Escape') return closeMenu();
      if (e.key !== 'Tab') return;
      // Tab cycles between the close button and the drawer links
      const stops = trapStops();
      const first = stops[0];
      const last = stops.at(-1);
      if (!panel.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    // Widening past the phone layout hides the menu button, so close the drawer with it
    matchMedia(DESKTOP).addEventListener('change', (e) => e.matches && closeMenu({ restoreFocus: false }));
  }

  // Header border darkens once the page has scrolled
  const onScroll = () => head?.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Reduced-motion toggle (stored, applied on reload)
  const toggle = document.querySelector('.lite-toggle');
  if (toggle) {
    const lite = isLite();
    toggle.setAttribute('aria-pressed', String(lite));
    toggle.querySelector('.lite-toggle__state').textContent = lite ? 'on' : 'off';
    toggle.addEventListener('click', () => {
      setLitePref(!lite);
      location.reload();
    });
  }

  setupNav();
  setupAccordions(menu);
  setupTheme();
  setupSecretDoor();
}

// Light/dark theme. partials/head.html sets data-theme before paint; this keeps the header button in step,
// stores the visitor's choice and follows the OS setting until they make one.
// Other modules (the companies globe) listen for the 'hope-theme' event to recolour themselves.
function setupTheme() {
  const btn = document.querySelector('.theme-btn');
  const meta = document.querySelector('meta[name="theme-color"]');
  const apply = (theme) => {
    root.setAttribute('data-theme', theme);
    meta?.setAttribute('content', theme === 'dark' ? '#282828' : '#FFFFFF');
    btn?.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    dispatchEvent(new CustomEvent('hope-theme', { detail: theme }));
  };
  const stored = () => {
    try {
      return localStorage.getItem('hope-theme');
    } catch {
      return null;
    }
  };
  apply(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  btn?.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('hope-theme', next);
    } catch {
      /* storage blocked: the choice lasts for this page view only */
    }
    apply(next);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!stored()) apply(e.matches ? 'dark' : 'light');
  });
}

export function setLitePref(on) {
  try {
    localStorage.setItem('hope-lite', on ? '1' : '0');
  } catch {
    /* storage blocked: the choice lasts for this page view only */
  }
}

// Secret door to the admin area: click the footer HOPE wordmark five times within three seconds.
// It only saves typing the address; the admin area itself always asks for an admin login.
export function setupSecretDoor() {
  const mark = document.querySelector('.foot__mark');
  if (!mark) return;
  let clicks = [];
  mark.addEventListener('click', () => {
    const now = Date.now();
    clicks = clicks.filter((t) => now - t < 3000).concat(now);
    if (clicks.length >= 5) location.href = '/hope-hq/';
  });
}

// ---------- Navigation: years, current page, dropdowns, drawer accordions ----------
const SESSION_KEY = 'hope-nav-years';
const SESSION_TTL = 10 * 60 * 1000;

function readCachedYears() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (cached && Date.now() - cached.at < SESSION_TTL && Array.isArray(cached.years)) return cached.years;
  } catch {
    /* no cache */
  }
  return null;
}

// Fills every [data-years] list (desktop panel and drawer) from the published batch years
async function fillYears() {
  const lists = [...document.querySelectorAll('[data-years]')];
  if (!lists.length) return;
  const render = (years) => {
    lists.forEach((ul) => {
      const drawer = ul.classList.contains('menu__sub');
      const rows = years.map(({ year, tracks }) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `/batches/${year}/`;
        const y = Object.assign(document.createElement('span'), { className: 'navyear__year', textContent: String(year) });
        const g = Object.assign(document.createElement('span'), { className: 'navyear__groups', textContent: tracks.map(trackLabel).join(' \u00b7 ') });
        const st = Object.assign(document.createElement('span'), { className: 'navyear__status', textContent: statusLabel(year) });
        a.className = 'navyear';
        a.append(y, g, st);
        if (drawer) a.setAttribute('aria-label', `${year}, ${tracks.map(trackLabel).join(' and ')}, ${statusLabel(year).toLowerCase()}`);
        li.append(a);
        return li;
      });
      const all = ul.querySelector('li:last-child').cloneNode(true);
      all.classList.add('navlist__all');
      const note = document.createElement('li');
      note.className = 'navlist__note';
      note.textContent = 'Years appear here once batches are published.';
      ul.replaceChildren(...rows, ...(rows.length ? [] : [note]), all);
    });
    markNavCurrent();
  };
  const cached = readCachedYears();
  if (cached) render(cached);
  const toYears = (list) => list.map(({ year, groups }) => ({ year, tracks: groups.map((g) => g.track) }));
  const apply = (years) => {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ at: Date.now(), years }));
    } catch {
      /* storage blocked */
    }
    render(years);
  };
  // A slow answer is not "no batches": keep what is shown and fill in when the data arrives
  const request = getBatchYears();
  const { value, timedOut } = await settle(request, 8000);
  if (timedOut) {
    if (!cached) render([]);
    request.then((list) => list.length && apply(toYears(list)));
    return;
  }
  if (!value.length) return cached ? undefined : render([]);
  apply(toYears(value));
}

// Mark the panel link that matches the current address (e.g. the 2027 row on /batches/2027/)
export function markNavCurrent() {
  const here = location.pathname.replace(/\/+$/, '') || '/';
  document.querySelectorAll('.site-nav__panel a, .menu__sub a').forEach((a) => {
    const path = new URL(a.href, location.origin).pathname.replace(/\/+$/, '') || '/';
    if (path === here) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}

function setupNav() {
  fillYears();
  markNavCurrent();
  const items = [...document.querySelectorAll('.site-nav__item[data-dropdown]')];
  if (!items.length) return;
  const links = (item) => [...item.querySelectorAll('.site-nav__panel a')];
  let openItem = null;
  let pinned = false;
  let openTimer = 0;
  let closeTimer = 0;
  let scrollAt = 0;

  const triggerOf = (item) => item.querySelector('.site-nav__trigger');
  const panelOf = (item) => item.querySelector('.site-nav__panel');

  function close({ restoreFocus = false } = {}) {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    if (!openItem) return;
    const item = openItem;
    openItem = null;
    pinned = false;
    panelOf(item).hidden = true;
    triggerOf(item).setAttribute('aria-expanded', 'false');
    if (restoreFocus) triggerOf(item).focus({ preventScroll: true });
  }

  function open(item, { pin }) {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    if (openItem && openItem !== item) close();
    if (openItem !== item) {
      openItem = item;
      scrollAt = scrollY;
      panelOf(item).hidden = false;
      triggerOf(item).setAttribute('aria-expanded', 'true');
    }
    pinned = pin;
  }

  items.forEach((item) => {
    const trigger = triggerOf(item);
    const mouse = (e) => e.pointerType === 'mouse';

    item.addEventListener('pointerenter', (e) => {
      if (!mouse(e) || !matchMedia(DESKTOP).matches) return;
      clearTimeout(closeTimer);
      if (openItem === item) return;
      clearTimeout(openTimer);
      // Moving from one open menu to the other switches at once; otherwise wait a moment so a fly-by does not open it
      if (openItem) open(item, { pin: false });
      else openTimer = setTimeout(() => open(item, { pin: false }), 120);
    });
    item.addEventListener('pointerleave', (e) => {
      if (!mouse(e)) return;
      clearTimeout(openTimer);
      if (openItem === item && !pinned) closeTimer = setTimeout(() => close(), 250);
    });

    trigger.addEventListener('click', () => {
      if (openItem === item && pinned) close();
      else open(item, { pin: true });
    });
    trigger.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      open(item, { pin: true });
      const list = links(item);
      (e.key === 'ArrowDown' ? list[0] : list.at(-1))?.focus();
    });

    panelOf(item).addEventListener('keydown', (e) => {
      const list = links(item);
      const i = list.indexOf(document.activeElement);
      const move = { ArrowDown: Math.min(i + 1, list.length - 1), ArrowUp: Math.max(i - 1, 0), Home: 0, End: list.length - 1 }[e.key];
      if (move != null) {
        e.preventDefault();
        list[move]?.focus();
      }
    });
    panelOf(item).addEventListener('click', (e) => {
      if (e.target.closest('a')) close();
    });
    // Tabbing (or Shift+Tab) out of the item closes it without stealing focus
    item.addEventListener('focusout', (e) => {
      if (e.relatedTarget && !item.contains(e.relatedTarget)) close();
    });
  });

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !openItem) return;
    const hadFocus = openItem.contains(document.activeElement);
    close({ restoreFocus: hadFocus });
  });
  addEventListener('pointerdown', (e) => {
    if (openItem && !openItem.contains(e.target)) close();
  });
  addEventListener(
    'scroll',
    () => {
      if (openItem && !pinned && Math.abs(scrollY - scrollAt) > 8) close();
    },
    { passive: true },
  );
  matchMedia(DESKTOP).addEventListener('change', () => close());
  document.addEventListener('visibilitychange', () => document.hidden && close());
}

// Drawer sections: one open at a time; the section holding the current page starts open
function setupAccordions(menu) {
  const groups = [...document.querySelectorAll('.menu__group')];
  if (!menu || !groups.length) return;
  const set = (group, on) => {
    const btn = group.querySelector('.menu__acc');
    btn.setAttribute('aria-expanded', String(on));
    group.querySelector('.menu__sub').hidden = !on;
  };
  groups.forEach((group) => {
    group.querySelector('.menu__acc').addEventListener('click', () => {
      const on = group.querySelector('.menu__acc').getAttribute('aria-expanded') !== 'true';
      groups.forEach((g) => set(g, g === group && on));
    });
  });
  const first = location.pathname.split('/')[1];
  const here = first === 'companies' ? 'achievements' : first;
  groups.forEach((g) => {
    set(g, g.dataset.section === here);
    g.classList.toggle('has-current', g.dataset.section === here);
  });
}
