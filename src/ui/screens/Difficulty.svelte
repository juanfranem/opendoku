<script lang="ts">
  import { onMount } from 'svelte';
  import { ChevronRight, CircleAlert, ClipboardPaste } from '@lucide/svelte';
  import { VARIANTS } from '../../domain/board';
  import {
    VARIANT_KEY,
    customPuzzle,
    readGivens,
    readTargetTime,
    readVariant,
    type CustomPuzzleError,
  } from '../../domain/custom';
  import { difficultiesFor, type Difficulty } from '../../domain/difficulty';
  import type { GameRecord } from '../../domain/records';
  import { computeStats } from '../../domain/statistics';
  import { t, tCount } from '../../i18n/index.svelte';
  import { goBack } from '../../router.svelte';
  import { allRecords } from '../../storage/repositories';
  import { randomSlot } from '../../domain/game';
  import {
    resumeSaved,
    savedGameIn,
    session,
    startCustomGame,
    startNewGame,
  } from '../../stores/game.svelte';
  import { settings, updateSettings } from '../../stores/settings.svelte';
  import Button from '../components/Button.svelte';
  import ChoiceGroup from '../components/ChoiceGroup.svelte';
  import Dialog from '../components/Dialog.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';
  import { formatDuration } from '../format';

  let pending: Difficulty | null = $state(null);
  let entering = $state(false);
  let text = $state('');
  let error: CustomPuzzleError | null = $state(null);

  function openEntry(): void {
    text = '';
    error = null;
    entering = true;
  }

  function playEntered(event: SubmitEvent): void {
    event.preventDefault();
    // A pasted link says its own variant; plain digits follow the chosen one.
    const variant = text.includes(`${VARIANT_KEY}=`) ? readVariant(text) : settings.variant;
    const givens = readGivens(text, variant);
    const result = givens
      ? customPuzzle(givens, variant)
      : ({ ok: false, error: 'format' } as const);
    if (!result.ok) {
      error = result.error;
      return;
    }
    entering = false;
    // A pasted "Beat my time" link keeps its time to beat.
    void startCustomGame(result.puzzle, readTargetTime(text));
  }

  let records: GameRecord[] = $state.raw([]);
  onMount(async () => {
    records = await allRecords();
  });

  /** "Best 4:12 · 7 wins" for a level already won; 6 × 6 games are not recorded (D-020). */
  function personalRecord(difficulty: Difficulty): string | null {
    if (settings.variant === 'six') return null;
    const { won, bestMs } = computeStats(records, difficulty);
    if (bestMs === null) return null;
    return tCount('difficulty.record', won, { time: formatDuration(bestMs) });
  }

  /** Levels of the chosen variant (fewer on the 6 × 6 board), easiest first. */
  const levels = $derived(difficultiesFor(settings.variant));

  /** The unfinished game of a level (in the chosen variant), if any. */
  const savedFor = (difficulty: Difficulty) =>
    savedGameIn(randomSlot(settings.variant, difficulty));

  /** Only the level's own saved game can be replaced (D-021): ask before that. */
  function choose(difficulty: Difficulty): void {
    if (session.loading) return;
    if (savedFor(difficulty)) pending = difficulty;
    else void startNewGame(difficulty);
  }

  function confirmNewGame(): void {
    const difficulty = pending;
    pending = null;
    if (difficulty) void startNewGame(difficulty);
  }

  function continueSaved(): void {
    const difficulty = pending;
    pending = null;
    if (difficulty) resumeSaved(randomSlot(settings.variant, difficulty), { replace: true });
  }
</script>

<main class="screen">
  <ScreenHeader title={t('difficulty.title')} onback={() => goBack()} />

  <ChoiceGroup
    legend={t('variant.title')}
    description={t(`variant.${settings.variant}.description`)}
    value={settings.variant}
    options={VARIANTS.map((v) => ({ value: v, label: t(`variant.${v}`) }))}
    onchange={(variant) => void updateSettings({ variant })}
  />

  <ul class="levels" aria-busy={session.loading}>
    {#each levels as difficulty, index (difficulty)}
      {@const record = personalRecord(difficulty)}
      {@const saved = savedFor(difficulty)}
      <li>
        <button
          type="button"
          class="level"
          disabled={session.loading}
          onclick={() => choose(difficulty)}
        >
          <span class="bars" aria-hidden="true">
            {#each levels as level, bar (level)}
              <span class:on={bar <= index}></span>
            {/each}
          </span>
          <span class="text">
            <span class="name">{t(`difficulty.${difficulty}`)}</span>
            <span class="description">{t(`difficulty.${difficulty}.description`)}</span>
            {#if saved}
              <span class="in-progress">
                {t('difficulty.inProgress', { time: formatDuration(saved.elapsedMs) })}
              </span>
            {/if}
            {#if record}<span class="record">{record}</span>{/if}
          </span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </li>
    {/each}
  </ul>

  <Button variant="secondary" disabled={session.loading} onclick={openEntry}>
    {#snippet icon()}<ClipboardPaste size={20} />{/snippet}
    {t('custom.title')}
  </Button>

  {#if session.loading}
    <p class="status" role="status">{t('difficulty.preparing')}</p>
  {/if}
</main>

<Dialog
  open={pending !== null}
  title={t('confirm.slot.title')}
  description={t('confirm.slot.body')}
  oncancel={() => (pending = null)}
>
  <Button variant="primary" onclick={continueSaved}>{t('home.continue')}</Button>
  <Button variant="danger" onclick={confirmNewGame}>{t('home.newGame')}</Button>
  <Button variant="text" onclick={() => (pending = null)}>{t('common.cancel')}</Button>
</Dialog>

<Dialog
  open={entering}
  title={t('custom.title')}
  description={savedGameIn('custom') ? t('confirm.replace.custom') : undefined}
  oncancel={() => (entering = false)}
>
  <form class="entry" onsubmit={playEntered}>
    <label for="custom-grid">{t('custom.help')}</label>
    <textarea
      id="custom-grid"
      rows="4"
      spellcheck="false"
      autocomplete="off"
      bind:value={text}
      aria-invalid={error !== null}
      aria-describedby={error ? 'custom-error' : undefined}></textarea>
    {#if error}
      <p id="custom-error" class="error" role="alert">
        <CircleAlert size={18} aria-hidden="true" />{t(`custom.error.${error}`)}
      </p>
    {/if}
    <Button variant="primary" type="submit" disabled={text.trim() === ''}>
      {t('custom.play')}
    </Button>
    <Button variant="secondary" onclick={() => (entering = false)}>{t('common.cancel')}</Button>
  </form>
</Dialog>

<style>
  .entry {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .entry label {
    color: var(--color-text-secondary);
  }

  textarea {
    width: 100%;
    padding: var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-small);
    background: var(--color-background);
    color: var(--color-text-primary);
    font: inherit;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.05em;
    resize: vertical;
    word-break: break-all;
  }

  textarea:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  /* Dark text for contrast; the icon carries the error colour. */
  .error {
    display: flex;
    gap: var(--space-2);
    margin: 0;
  }

  .error :global(svg) {
    flex-shrink: 0;
    margin-top: 0.15em;
    color: var(--color-error);
  }

  .screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    width: min(100%, 32rem);
    margin: 0 auto;
    padding: var(--space-4);
  }

  .levels {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .level {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    width: 100%;
    min-height: 4.5rem;
    padding: var(--space-4);
    border: 2px solid transparent;
    border-radius: var(--radius-card);
    background: var(--color-surface);
    box-shadow: var(--shadow-sm);
    color: var(--color-text-primary);
    text-align: left;
    cursor: pointer;
    transition:
      border-color var(--duration-micro) var(--ease-out),
      transform var(--duration-micro) var(--ease-out);
  }

  .level:hover:not(:disabled) {
    border-color: var(--color-primary-light);
  }

  .level:active:not(:disabled) {
    transform: scale(0.98);
  }

  .level:disabled {
    cursor: progress;
    opacity: 0.6;
  }

  .bars {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 1.5rem;
  }

  .bars span {
    width: 5px;
    border-radius: 2px;
    background: var(--color-border);
  }

  .bars span:nth-child(1) {
    height: 25%;
  }
  .bars span:nth-child(2) {
    height: 40%;
  }
  .bars span:nth-child(3) {
    height: 55%;
  }
  .bars span:nth-child(4) {
    height: 70%;
  }
  .bars span:nth-child(5) {
    height: 85%;
  }
  .bars span:nth-child(6) {
    height: 100%;
  }

  .bars span.on {
    background: var(--color-primary);
  }

  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
  }

  .name {
    font-size: var(--text-subtitle);
    font-weight: 600;
  }

  .description {
    color: var(--color-text-secondary);
  }

  .in-progress {
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .record {
    color: var(--color-primary);
    font-size: var(--text-secondary);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .status {
    margin: 0;
    color: var(--color-text-secondary);
    text-align: center;
  }
</style>
