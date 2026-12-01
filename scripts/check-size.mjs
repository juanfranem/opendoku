// Fails when the built app grows past its size budget (gzip, as served).
// Run after `npm run build`. Fonts and icons are not counted: they change rarely.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

/** Budgets in kB (gzip). Raise them deliberately, in the same change that needs it. */
const BUDGETS = { js: 120, css: 10 };

const dir = 'dist/assets';
const totals = { js: 0, css: 0 };
for (const name of readdirSync(dir)) {
  const kind = name.endsWith('.js') ? 'js' : name.endsWith('.css') ? 'css' : null;
  if (kind) totals[kind] += gzipSync(readFileSync(join(dir, name)), { level: 9 }).length / 1000;
}

let failed = false;
for (const [kind, budget] of Object.entries(BUDGETS)) {
  const size = totals[kind];
  const over = size > budget;
  failed ||= over;
  console.log(`${over ? 'FAIL' : 'ok  '} ${kind}: ${size.toFixed(1)} kB of ${budget} kB (gzip)`);
}
if (failed) process.exit(1);
