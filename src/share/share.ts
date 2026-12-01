/**
 * Share a finished game as text and as a PNG result card drawn on the device.
 * Fallbacks: image + text → text only → copy to clipboard.
 */
import { dailyNumber, weeklyChallenge } from '../domain/daily';
import { t, tCount } from '../i18n/index.svelte';
import type { GameRecord } from '../storage/db';
import { formatDuration } from '../ui/format';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

const SIZE = 1080;

export function shareText(record: GameRecord): string {
  const values = {
    time: formatDuration(record.elapsedMs),
    mistakes: tCount('share.mistakes', record.mistakes),
    hints: tCount('share.hints', record.hintsUsed),
  };
  // Daily and weekly challenges are the same for everyone: their number lets friends compare.
  if (record.source.kind === 'daily')
    return t('share.daily', {
      ...values,
      number: dailyNumber(record.source.date),
      result: record.result === 'won' ? '✅' : '❌',
    });
  if (record.source.kind === 'weekly')
    return t('share.weekly', {
      ...values,
      number: weeklyChallenge(record.source.week).number,
      result: record.result === 'won' ? '✅' : '❌',
    });
  return t('share.text', { ...values, difficulty: t(`difficulty.${record.difficulty}`) });
}

/** Resolves a design token (which may use light-dark()) to a concrete colour for the active theme. */
function tokenColor(name: string): string {
  const probe = document.createElement('span');
  probe.style.color = `var(--color-${name})`;
  probe.style.display = 'none';
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Draws the result card. Uses the bundled fonts and the current theme colours. */
export async function renderResultCard(record: GameRecord): Promise<Blob> {
  await Promise.all([
    document.fonts.load('700 160px Poppins'),
    document.fonts.load('600 48px Poppins'),
    document.fonts.load('500 40px Inter'),
  ]);
  const c = {
    background: tokenColor('background'),
    surface: tokenColor('surface'),
    primary: tokenColor('primary'),
    onPrimary: tokenColor('on-primary'),
    text: tokenColor('text-primary'),
    muted: tokenColor('text-secondary'),
    soft: tokenColor('surface-secondary'),
  };

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = c.background;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = c.surface;
  roundRect(ctx, 90, 90, SIZE - 180, SIZE - 180, 64);

  // Logo: violet rounded square with a 3×3 grid.
  const logo = 128;
  const lx = (SIZE - logo) / 2;
  ctx.fillStyle = c.primary;
  roundRect(ctx, lx, 160, logo, logo, 32);
  ctx.fillStyle = c.onPrimary;
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 3; col++) {
      roundRect(ctx, lx + 17 + col * 34, 177 + r * 34, 26, 26, 7);
    }
  }

  ctx.fillStyle = c.text;
  ctx.font = '600 48px Poppins, sans-serif';
  ctx.fillText(t('app.name'), SIZE / 2, 365);

  ctx.fillStyle = c.muted;
  ctx.font = '500 40px Inter, sans-serif';
  ctx.fillText(
    `${record.result === 'won' ? t('results.won') : t('results.lost')} · ${t(`difficulty.${record.difficulty}`)}`,
    SIZE / 2,
    430,
  );

  ctx.fillStyle = c.primary;
  ctx.font = '700 160px Poppins, sans-serif';
  ctx.fillText(formatDuration(record.elapsedMs), SIZE / 2, 640);

  // Two stat chips: mistakes and hints.
  const stats = [
    [t('results.mistakes'), String(record.mistakes)],
    [t('results.hints'), String(record.hintsUsed)],
  ] as const;
  stats.forEach(([label, value], i) => {
    const w = 360;
    const x = SIZE / 2 - w - 15 + i * (w + 30);
    ctx.fillStyle = c.soft;
    roundRect(ctx, x, 720, w, 180, 36);
    ctx.fillStyle = c.text;
    ctx.font = '700 72px Poppins, sans-serif';
    ctx.fillText(value, x + w / 2, 815);
    ctx.fillStyle = c.muted;
    ctx.font = '500 34px Inter, sans-serif';
    ctx.fillText(label, x + w / 2, 870);
  });

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas export failed'))),
      'image/png',
    ),
  );
}

async function copy(text: string): Promise<ShareOutcome> {
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** Shares a link with the system share sheet, or copies it. */
export async function shareLink(url: string, text: string): Promise<ShareOutcome> {
  try {
    if (navigator.share) {
      await navigator.share({ url, text });
      return 'shared';
    }
    return copy(url);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    return copy(url);
  }
}

/**
 * Shares the result. Pass a pre-rendered `card` so the share call happens
 * immediately inside the user's tap (some browsers require that).
 */
export async function shareResult(record: GameRecord, card: Blob | null): Promise<ShareOutcome> {
  const text = shareText(record);
  try {
    if (card) {
      const files = [new File([card], 'opendoku-result.png', { type: 'image/png' })];
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files, text });
        return 'shared';
      }
    }
    if (navigator.share) {
      await navigator.share({ text });
      return 'shared';
    }
    return copy(text);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    return copy(text);
  }
}
