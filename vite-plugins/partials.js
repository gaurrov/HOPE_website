import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Placeholder domain: replace with the college's real address (appears in the drawer, footer and FAQ).
const CONTACT_EMAIL = 'hope@yourcollege.edu';

const PAGES = new Set(['home', 'batches', 'companies', 'alumni']);

// "/index.html" -> home, "/batches/", "/batches/view/index.html", "/batches/elite/" -> batches
export function pageKey(path) {
  const clean = String(path).split(/[?#]/)[0].replace(/index\.html$/, '').replace(/\/+$/, '');
  if (clean === '') return 'home';
  const first = clean.split('/')[1];
  return PAGES.has(first) ? first : null;
}

// Shared head, header and footer live in partials/ and are injected into every public page,
// in dev, preview and build. Edit the partial once instead of five HTML files.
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
          if (!key) throw new Error(`hope-partials: cannot derive a page key for "${ctx.path}"; add it to PAGES`);
          out = out.replace(new RegExp(`data-nav="${key}"`, 'g'), `data-nav="${key}" aria-current="page"`);
        }
        // Dev only: Vite injects imported CSS with JS, so pages flash unstyled and the footer jumps.
        // Linking the sheets in <head> makes them render-blocking like the production build.
        if (hasHeader && ctx.server) {
          const key = pageKey(ctx.path);
          const sheets = ['tokens', 'base', 'components', 'chrome', key === 'home' ? 'sections' : 'pages', ...(key === 'companies' ? ['globe'] : [])];
          const links = sheets.map((s) => `<link rel="stylesheet" href="/src/styles/${s}.css" />`).join(' ');
          out = out.replace('</head>', `${links}</head>`);
        }
        return out.replaceAll('%CONTACT_EMAIL%', CONTACT_EMAIL);
      },
    },
  };
}
