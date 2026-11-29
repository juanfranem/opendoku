// Renders the app icons (PNG) from SVG with Playwright's Chromium.
// Run after changing the logo: `node scripts/generate-icons.mjs`.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = new URL('../public/icons/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const VIOLET = '#8055D9';

/** 3×3 rounded-square grid inside a square of `size`, occupying `scale` of it. */
function grid(size, scale) {
  const area = size * scale;
  const offset = (size - area) / 2;
  const cell = area / 3.6;
  const gap = (area - cell * 3) / 2;
  let rects = '';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const x = offset + c * (cell + gap);
      const y = offset + r * (cell + gap);
      rects += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${cell * 0.25}" fill="#fff"/>`;
    }
  }
  return rects;
}

const icons = [
  // Regular icon: rounded square, transparent corners.
  ...[192, 512].map((size) => ({
    name: `icon-${size}.png`,
    size,
    svg: `<rect width="${size}" height="${size}" rx="${size * 0.25}" fill="${VIOLET}"/>${grid(size, 0.56)}`,
  })),
  // Maskable: full-bleed background, glyph inside the 80% safe zone.
  ...[192, 512].map((size) => ({
    name: `maskable-${size}.png`,
    size,
    svg: `<rect width="${size}" height="${size}" fill="${VIOLET}"/>${grid(size, 0.44)}`,
  })),
  // Apple touch icon: iOS applies its own mask, so no transparency.
  {
    name: 'apple-touch-icon.png',
    size: 180,
    svg: `<rect width="180" height="180" fill="${VIOLET}"/>${grid(180, 0.5)}`,
  },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { name, size, svg } of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}</style><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${svg}</svg>`,
  );
  await page
    .locator('svg')
    .screenshot({ path: fileURLToPath(new URL(name, OUT)), omitBackground: true });
  console.log('wrote', name);
}
await browser.close();
