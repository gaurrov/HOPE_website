import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Placeholder domain: replace with the college's real address (appears in the drawer, footer and FAQ).
const CONTACT_EMAIL = 'hope@yourcollege.edu';

// First path segment -> the nav item marked current. /companies/ belongs to Achievements (placements on the globe).
const NAV_KEYS = {
  batches: 'batches',
  achievements: 'achievements',
  companies: 'achievements',
  mentors: 'mentors',
  alumni: 'alumni',
  events: 'events',
};

const firstSegment = (path) => String(path).split(/[?#]/)[0].replace(/index\.html$/, '').replace(/\/+$/, '').split('/')[1] || '';

// "/index.html" -> home, "/batches/", "/batches/view/index.html", "/batches/2027/" -> batches, "/companies/" -> achievements
export function pageKey(path) {
  const first = firstSegment(path);
  if (first === '') return 'home';
  return Object.hasOwn(NAV_KEYS, first) ? NAV_KEYS[first] : null;
}

// Shared head, header and footer live in partials/ and are injected into every public page,
// in dev, preview and build. Edit the partial once instead of every HTML file.
export function partials(root) {
  const dir = resolve(root, 'partials');
  const read = (name) => readFileSync(resolve(dir, `${name}.html`), 'utf8');
  const include = (html, depth = 0) =>
    html.replace(/<!--@include ([a-z-]+)-->/g, (_, name) => (depth > 2 ? '' : include(read(name), depth + 1)));

  return {
    name: 'hope-partials',
    configureServer(server) {
      server.watcher.add(dir);
      const reload = (file) => {
        if (file.startsWith(dir)) server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('change', reload);
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const hasHeader = html.includes('<!--@include header-->');
        let out = include(html);
        if (hasHeader) {
          const key = pageKey(ctx.path);
          if (!key) throw new Error(`hope-partials: cannot derive a page key for "${ctx.path}"; add it to NAV_KEYS`);
          out = out.replace(new RegExp(`data-nav="${key}"`, 'g'), `data-nav="${key}" aria-current="page"`);
        }
        // Dev only: Vite injects imported CSS with JS, so pages flash unstyled and the footer jumps.
        // Linking the sheets in <head> makes them render-blocking like the production build.
        if (hasHeader && ctx.server) {
          const first = firstSegment(ctx.path);
          const sheets = ['tokens', 'base', 'components', 'chrome', first === '' ? 'sections' : 'pages'];
          if (first === 'companies') sheets.push('globe');
          if (first === 'achievements' && existsSync(resolve(root, 'src/styles/achievements.css'))) sheets.push('achievements');
          const links = sheets.map((s) => `<link rel="stylesheet" href="/src/styles/${s}.css" />`).join(' ');
          out = out.replace('</head>', `${links}</head>`);
        }
        return out.replaceAll('%CONTACT_EMAIL%', CONTACT_EMAIL);
      },
    },
  };
}
