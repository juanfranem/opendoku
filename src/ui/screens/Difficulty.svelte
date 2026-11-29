<script lang="ts">
  import { ChevronRight } from '@lucide/svelte';
  import { DIFFICULTIES, LEVELS, type Difficulty } from '../../domain/difficulty';
  import { t } from '../../i18n/index.svelte';
  import { goBack } from '../../router.svelte';
  import { session, startNewGame } from '../../stores/game.svelte';
  import Button from '../components/Button.svelte';
  import Dialog from '../components/Dialog.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';

  let pending: Difficulty | null = $state(null);

  function choose(difficulty: Difficulty): void {
    if (session.loading) return;
    if (session.game?.status === 'playing') pending = difficulty;
    else void startNewGame(difficulty);
  }

  function confirmNewGame(): void {
    const difficulty = pending;
    pending = null;
    if (difficulty) void startNewGame(difficulty);
  }
</script>

<main class="screen">
  <ScreenHeader title={t('difficulty.title')} onback={() => goBack()} />

  <ul class="levels" aria-busy={session.loading}>
    {#each DIFFICULTIES as difficulty (difficulty)}
      <li>
        <button
          type="button"
          class="level"
          disabled={session.loading}
          onclick={() => choose(difficulty)}
        >
          <span class="bars" aria-hidden="true">
            {#each [1, 2, 3, 4, 5] as bar (bar)}
              <span class:on={bar <= LEVELS[difficulty].tier}></span>
            {/each}
          </span>
          <span class="text">
            <span class="name">{t(`difficulty.${difficulty}`)}</span>
            <span class="description">{t(`difficulty.${difficulty}.description`)}</span>
          </span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </li>
    {/each}
  </ul>

  {#if session.loading}
    <p class="status" role="status">{t('difficulty.preparing')}</p>
  {/if}
</main>

<Dialog
  open={pending !== null}
  title={t('confirm.newGame.title')}
  description={t('confirm.newGame.body')}
  oncancel={() => (pending = null)}
>
  <Button variant="primary" onclick={confirmNewGame}>{t('confirm.newGame.action')}</Button>
  <Button variant="secondary" onclick={() => (pending = null)}>{t('common.cancel')}</Button>
</Dialog>

<style>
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
    height: 30%;
  }
  .bars span:nth-child(2) {
    height: 45%;
  }
  .bars span:nth-child(3) {
    height: 60%;
  }
  .bars span:nth-child(4) {
    height: 80%;
  }
  .bars span:nth-child(5) {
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

  .status {
    margin: 0;
    color: var(--color-text-secondary);
    text-align: center;
  }
</style>
