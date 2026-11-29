<script lang="ts">
  import { Heart, Pause, Timer } from '@lucide/svelte';
  import { onDestroy, onMount } from 'svelte';
  import { isDigit } from '../../domain/board';
  import { digitProgress, hintsRemaining } from '../../domain/game';
  import { t } from '../../i18n/index.svelte';
  import { navigate } from '../../router.svelte';
  import {
    erase,
    flushSave,
    hint,
    inputDigit,
    moveSelection,
    pause,
    quit,
    redoMove,
    restart,
    resume,
    select,
    selectedIsEditable,
    session,
    suspend,
    toggleNotesMode,
    undoMove,
  } from '../../stores/game.svelte';
  import { settings } from '../../stores/settings.svelte';
  import ActionBar from '../components/ActionBar.svelte';
  import Board from '../components/Board.svelte';
  import Button from '../components/Button.svelte';
  import Dialog from '../components/Dialog.svelte';
  import IconButton from '../components/IconButton.svelte';
  import NumberPad from '../components/NumberPad.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';
  import { formatDuration } from '../format';

  type PauseView = 'menu' | 'restart' | 'quit';
  let pauseView: PauseView = $state('menu');

  const game = $derived(session.game);
  const progress = $derived(game ? digitProgress(game) : null);
  const current = $derived(game && session.selected !== null ? game.values[session.selected]! : 0);

  function onVisibilityChange(): void {
    if (document.visibilityState === 'hidden') pause();
  }

  const ARROWS: Record<string, [number, number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
    w: [-1, 0],
    s: [1, 0],
    a: [0, -1],
    d: [0, 1],
  };

  function onKeydown(event: KeyboardEvent): void {
    if (session.paused || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('dialog, input, select, textarea')) return;
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

    // Digits by physical key so Shift+digit (note) works on every keyboard layout.
    const digit = Number(/^(?:Digit|Numpad)([0-9])$/.exec(event.code)?.[1] ?? NaN);
    let handled = true;
    if (mod && key === 'z') {
      if (event.shiftKey) redoMove();
      else undoMove();
    } else if (mod && key === 'y') redoMove();
    else if (mod) handled = false;
    else if (isDigit(digit)) inputDigit(digit, event.shiftKey);
    else if (digit === 0 || key === 'Backspace' || key === 'Delete') erase();
    else if (key in ARROWS) moveSelection(...ARROWS[key]!);
    else if (key === 'n') toggleNotesMode();
    else if (key === 'h') hint();
    else if (key === 'Escape' || key === 'p') openPause();
    else handled = false;
    if (handled) event.preventDefault();
  }

  function openPause(): void {
    pauseView = 'menu';
    pause();
  }

  onMount(() => {
    if (!session.game) {
      navigate('home', { replace: true });
      return;
    }
    if (!session.paused) resume();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushSave);
  });

  onDestroy(() => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', flushSave);
    suspend();
  });
</script>

<svelte:window onkeydown={onKeydown} />

{#if game && progress}
  <main class="game">
    <div class="header">
      <ScreenHeader
        title={t(`difficulty.${game.puzzle.difficulty}`)}
        onback={() => navigate('home', { replace: true })}
      >
        {#snippet actions()}
          <IconButton label={t('game.pause')} onclick={openPause}><Pause /></IconButton>
        {/snippet}
      </ScreenHeader>
    </div>

    <div class="info">
      <span class="stat">
        <Timer size={18} aria-hidden="true" />
        <span class="visually-hidden">{t('game.time')}</span>
        <span class="time">{formatDuration(game.elapsedMs)}</span>
      </span>
      <span class="stat" class:alert={game.mistakes > 0}>
        <Heart size={18} aria-hidden="true" />
        {t('game.mistakes')}:
        {game.mistakes}{game.rules.mistakeLimit === null ? '' : `/${game.rules.mistakeLimit}`}
      </span>
    </div>

    <div class="board">
      <Board
        {game}
        selected={session.selected}
        hidden={session.paused}
        highlightPeers={settings.highlightPeers}
        highlightSame={settings.highlightSameNumber}
        onselect={select}
      />
    </div>

    <div class="controls">
      <ActionBar
        canUndo={game.undo.length > 0}
        canRedo={game.redo.length > 0}
        notesMode={session.notesMode}
        hintsLeft={hintsRemaining(game)}
        onundo={undoMove}
        onredo={redoMove}
        onnotes={toggleNotesMode}
        onhint={hint}
        onerase={erase}
      />
      <NumberPad
        {progress}
        {current}
        disabled={!selectedIsEditable()}
        ondigit={(digit) => inputDigit(digit)}
      />
    </div>
  </main>

  <Dialog
    open={session.paused}
    title={pauseView === 'menu'
      ? t('pause.title')
      : pauseView === 'restart'
        ? t('confirm.restart.title')
        : t('confirm.quit.title')}
    description={pauseView === 'restart'
      ? t('confirm.restart.body')
      : pauseView === 'quit'
        ? t('confirm.quit.body')
        : undefined}
    oncancel={() => (pauseView === 'menu' ? resume() : (pauseView = 'menu'))}
  >
    {#if pauseView === 'menu'}
      <Button variant="primary" onclick={resume}>{t('pause.resume')}</Button>
      <Button variant="secondary" onclick={() => (pauseView = 'restart')}>
        {t('pause.restart')}
      </Button>
      <Button variant="secondary" onclick={() => (pauseView = 'quit')}>{t('pause.quit')}</Button>
    {:else if pauseView === 'restart'}
      <Button variant="primary" onclick={restart}>{t('confirm.restart.action')}</Button>
      <Button variant="secondary" onclick={() => (pauseView = 'menu')}>{t('common.cancel')}</Button>
    {:else}
      <Button variant="primary" onclick={() => void quit()}>{t('confirm.quit.action')}</Button>
      <Button variant="secondary" onclick={() => (pauseView = 'menu')}>{t('common.cancel')}</Button>
    {/if}
  </Dialog>
{/if}

<style>
  /* Portrait (default): header, info, board, actions, pad stacked. */
  .game {
    --gap: var(--space-3);
    display: grid;
    grid-template-areas: 'header' 'info' 'board' 'controls';
    grid-template-rows: auto auto auto 1fr;
    gap: var(--gap);
    width: min(100%, 36rem);
    min-height: 100dvh;
    margin: 0 auto;
    padding: var(--space-2) var(--space-4) var(--space-4);
  }

  .header {
    grid-area: header;
  }

  .info {
    grid-area: info;
    display: flex;
    justify-content: space-between;
    padding: 0 var(--space-1);
    color: var(--color-text-secondary);
  }

  .stat {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }

  .stat.alert {
    color: var(--color-error);
  }

  .time {
    font-variant-numeric: tabular-nums;
    color: var(--color-text-primary);
    font-weight: 500;
  }

  .board {
    grid-area: board;
    justify-self: center;
    /* Fit the width, but leave room below for actions and the number pad. */
    width: min(100% * var(--board-fill), 34rem * var(--board-scale), 100dvh - 19rem);
    min-width: 16rem;
  }

  .controls {
    grid-area: controls;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    align-self: start;
  }

  /* Landscape and wide screens: board on the left, controls on the right. */
  @media (min-aspect-ratio: 1/1) and (min-width: 35rem) {
    .game {
      grid-template-areas: 'header header' 'board info' 'board controls';
      grid-template-columns: auto minmax(15rem, 22rem);
      grid-template-rows: auto auto 1fr;
      column-gap: var(--space-6);
      width: auto;
      max-width: 100%;
      justify-content: center;
    }

    .board {
      width: min((100dvh - 6rem) * var(--board-fill), 100vw - 28rem, 45rem * var(--board-scale));
      align-self: start;
    }

    .controls {
      --pad-columns: 3;
      /* Three rows of keys share the height left under the info row and actions. */
      --pad-key-height: clamp(var(--target-min), (100dvh - 15rem) / 3, 5.5rem);
      --action-columns: 5;
    }
  }
</style>
