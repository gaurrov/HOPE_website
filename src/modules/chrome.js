// Shared chrome on every public page: header state, the mobile drawer, the lite toggle and the hidden admin entry.

const root = document.documentElement;
const isLite = () => root.classList.contains('lite');

export function setupChrome() {
  const head = document.querySelector('.site-head');
  const menu = document.getElementById('menu');
  const menuBtn = document.querySelector('.menu-btn');
  const panel = menu?.querySelector('.menu__panel');
  const inertTargets = () => [document.querySelector('main'), document.querySelector('.site-foot')].filter(Boolean);
  let hideTimer = 0;

  function openMenu() {
    if (!menu || !menu.hidden) return;
    clearTimeout(hideTimer);
    menu.hidden = false;
    requestAnimationFrame(() => menu.classList.add('is-open'));
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.setAttribute('aria-label', 'Close menu');
    root.style.overflow = 'hidden';
    inertTargets().forEach((n) => (n.inert = true));
    panel.querySelector('a')?.focus({ preventScroll: true });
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
      const stops = [...panel.querySelectorAll('button, a[href]')];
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
    matchMedia('(min-width: 768px)').addEventListener('change', (e) => e.matches && closeMenu({ restoreFocus: false }));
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
