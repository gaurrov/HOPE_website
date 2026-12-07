// /batches/: one large card per batch, each opening that batch's own page.
import { initInner, batchCard } from './inner.js';
import { getBatches, getBatchStats, withTimeout } from '../lib/data.js';
import { emptyState } from '../lib/render.js';

async function start() {
  const box = document.querySelector('.bcards');
  const [batches, stats] = await Promise.all([withTimeout(getBatches(), []), withTimeout(getBatchStats(), {})]);
  box.replaceChildren(
    ...(batches.length ? batches.map((b) => batchCard(b, stats[b.id])) : [emptyState('Batches will appear here once they are added.')]),
  );
}

initInner();
start();
