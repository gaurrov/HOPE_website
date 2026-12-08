import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { partials } from './vite-plugins/partials.js';

// Two sections are served by one template each:
//   /batches/<year or slug>/        (e.g. /batches/2027/, /batches/elite/)  -> batches/view/
//   /achievements/<category>/       (e.g. /achievements/hackathons/)        -> achievements/view/
// vercel.json does the same rewrites in production; this plugin does them for `vite` and `vite preview`.
// Keep the two in sync.
const ROUTES = [
  { match: /^\/batches\/(?!view\/?(\?|$))[a-z0-9-]+\/?(\?.*)?$/i, target: '/batches/view/' },
  { match: /^\/achievements\/(?!view\/?(\?|$))[a-z0-9-]+\/?(\?.*)?$/i, target: '/achievements/view/' },
];
function sectionPages() {
  const rewrite = (req, _res, next) => {
    const route = ROUTES.find((r) => r.match.test(req.url));
    if (route) req.url = `${route.target}${req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''}`;
    next();
  };
  return {
    name: 'hope-section-pages',
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

// Multi-page build: each folder index.html works on any static server without rewrites.
export default defineConfig({
  plugins: [partials(import.meta.dirname), sectionPages()],
  build: {
    // The globe chunk (Three.js plus world map data) is about 600 kB and loads only on /companies/
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        batches: resolve(import.meta.dirname, 'batches/index.html'),
        batch: resolve(import.meta.dirname, 'batches/view/index.html'),
        achievements: resolve(import.meta.dirname, 'achievements/index.html'),
        achievement: resolve(import.meta.dirname, 'achievements/view/index.html'),
        mentors: resolve(import.meta.dirname, 'mentors/index.html'),
        events: resolve(import.meta.dirname, 'events/index.html'),
        companies: resolve(import.meta.dirname, 'companies/index.html'),
        alumni: resolve(import.meta.dirname, 'alumni/index.html'),
        admin: resolve(import.meta.dirname, 'hope-hq/index.html'),
      },
    },
  },
});
