<script lang="ts">
  import { Heart, Pause, Timer, Wrench } from '@lucide/svelte';
  import { onDestroy, onMount } from 'svelte';
  import { geometryOf, isDigit } from '../../domain/board';
  import {
    canGoToBookmark,
    digitProgress,
    hasColors,
    hasMarks,
    hintsRemaining,
    isEditable,
    progressRatio,
  } from '../../domain/game';
  import { getLocale, t } from '../../i18n/index.svelte';
  import { shareLink as puzzleLink } from '../../domain/custom';
  import { navigate } from '../../router.svelte';
  import { shareLink } from '../../share/share';
  import {
    activeDigit,
    backToCorrect,
    checkBoard,
    clearAllColors,
    colorSelected,
    erase,
    fillNotes,
    flushSave,
    hint,
    inputDigit,
    moveSelection,
    extendSelection,
    selectGroup,
    nextHintPlaces,
    pause,
    placeBookmark,
    pressPadDigit,
    quit,
    redoMove,
    restart,
    resume,
    returnToBookmark,
    reviewNotes,
    selectedIsEditable,
    session,
    suspend,
    tapCell,
    toggleNotesMode,
    undoMove,
  } from '../../stores/game.svelte';
  import { settings } from '../../stores/settings.svelte';
  import { TOUR_STEPS, endTour, nextTip, startTourIfNew, tour } from '../../stores/tour.svelte';
  import { showToast } from '../../stores/toast.svelte';
  import { keepScreenOn } from '../../stores/wake-lock';
  import ActionBar from '../components/ActionBar.svelte';
  import Board from '../components/Board.svelte';
  import PrintSheet from '../components/PrintSheet.svelte';
  import Button from '../components/Button.svelte';
  import Dialog from '../components/Dialog.svelte';
  import IconButton from '../components/IconButton.svelte';
  import NumberPad from '../components/NumberPad.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';
  import { capitalizeFirst, formatDuration } from '../format';

  type PauseView = 'menu' | 'restart' | 'quit' | 'shortcuts';
  let pauseView: PauseView = $state('menu');
  /** Shortcuts opened with `?` close straight back to the game; from the menu, back to it. */
  let shortcutsFromKey = $state(false);

  /** Key caps stay as printed on most keyboards; only the actions are translated. */
  /** Digit keys of the board: 1–9, or 1–6 on a 6 × 6 board. */
  const digitKeys = $derived(`1–${session.game ? geometryOf(session.game.puzzle).size : 9}`);
  const shortcuts = $derived([
    { keys: ['↑ ↓ ← →', 'W A S D'], action: t('shortcuts.move') },
    { keys: ['Shift + ↑ ↓ ← →'], action: t('shortcuts.select') },
    { keys: [digitKeys], action: t('shortcuts.digit') },
    {
      keys: [`Shift + ${digitKeys}`],
      action: t(settings.noteStyle === 'grid' ? 'shortcuts.note' : 'shortcuts.cornerNote'),
    },
    { keys: ['N'], action: t('shortcuts.notesMode') },
    { keys: ['Backspace', 'Delete', '0'], action: t('shortcuts.erase') },
    { keys: ['H'], action: t('shortcuts.hint') },
    ...(settings.cellColors ? [{ keys: ['C'], action: t('shortcuts.color') }] : []),
    { keys: ['Ctrl/⌘ + Z'], action: t('shortcuts.undo') },
    { keys: ['Ctrl/⌘ + Shift + Z', 'Ctrl/⌘ + Y'], action: t('shortcuts.redo') },
    { keys: ['Esc', 'P'], action: t('shortcuts.pause') },
    { keys: ['?'], action: t('shortcuts.help') },
  ]);
  /** Erase or hint waiting for confirmation (optional settings). */
  let confirming: 'erase' | 'hint' | null = $state(null);

  const game = $derived(session.game);
  const progress = $derived(game ? digitProgress(game) : null);
  const numberFirst = $derived(settings.inputMode === 'digit');
  const current = $derived(
    numberFirst
      ? (activeDigit() ?? 0)
      : game && session.selected !== null
        ? game.values[session.selected]!
        : 0,
  );
  const onCompletion = $derived(game?.rules.validation === 'onCompletion');
  const ratio = $derived(game ? progressRatio(game) : 0);
  /** Time to beat from a "Beat my time" link. */
  const target = $derived(game?.source.kind === 'custom' ? (game.source.target ?? null) : null);
  const percent = $derived(new Intl.NumberFormat(getLocale(), { style: 'percent' }).format(ratio));

  function requestErase(): void {
    const cells =
      session.group.length > 0
        ? session.group
        : session.selected === null
          ? []
          : [session.selected];
    const hasContent =
      game !== null && cells.some((cell) => isEditable(game, cell) && hasMarks(game, cell));
    if (settings.confirmErase && hasContent) confirming = 'erase';
    else erase();
  }

  function requestHint(): void {
    // Step-by-step hints only use a hint (and so only ask) on the step that places the digit.
    if (settings.confirmHint && game && hintsRemaining(game) !== 0 && nextHintPlaces())
      confirming = 'hint';
    else hint();
  }

  function confirmAction(): void {
    if (confirming === 'erase') erase();
    else if (confirming === 'hint') hint();
    confirming = null;
  }

  let toolsOpen = $state(false);

  /** Closes the Tools menu and runs the tool on the board. */
  function useTool(tool: () => void): void {
    toolsOpen = false;
    tool();
  }

  // Touch-only devices have no keyboard to use the shortcuts with (`?` still opens them).
  const hasKeyboardPointer = window.matchMedia('(any-pointer: fine)').matches;

  /** "Expert", "Expert · Diagonal", or "Hard · X-Wing" for a technique drill. */
  const title = $derived.by(() => {
    if (game === null) return '';
    const level = t(`difficulty.${game.puzzle.difficulty}`);
    if (game.source.kind === 'drill')
      return `${level} · ${capitalizeFirst(t(`technique.${game.source.technique}`), getLocale())}`;
    return game.puzzle.variant ? `${level} · ${t(`variant.${game.puzzle.variant}`)}` : level;
  });
  // Some installed web apps (iOS home-screen apps) have no print dialog.
  const canPrint = typeof window.print === 'function';

  async function sharePuzzle(): Promise<void> {
    if (!game) return;
    const url = puzzleLink(
      game.puzzle.givens,
      location.origin + location.pathname,
      undefined,
      game.puzzle.variant,
    );
    const outcome = await shareLink(url, t('share.puzzleText'));
    if (outcome === 'copied') showToast(t('share.linkCopied'));
    else if (outcome === 'failed') showToast(t('share.failed'));
  }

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
    // By character: `?` sits on a different key in every layout.
    if (!mod && event.key === '?') openShortcuts();
    else if (mod && key === 'z') {
      if (event.shiftKey) redoMove();
      else undoMove();
    } else if (mod && key === 'y') redoMove();
    else if (mod) handled = false;
    else if (isDigit(digit)) inputDigit(digit, event.shiftKey);
    else if (digit === 0 || key === 'Backspace' || key === 'Delete') requestErase();
    else if (key in ARROWS) (event.shiftKey ? extendSelection : moveSelection)(...ARROWS[key]!);
    else if (key === 'n') toggleNotesMode();
    else if (key === 'h') requestHint();
    else if (key === 'c' && settings.cellColors) colorSelected();
    else if (key === 'Escape' || key === 'p') openPause();
    else handled = false;
    if (handled) event.preventDefault();
  }

  function openPause(): void {
    pauseView = 'menu';
    pause();
  }

  function openShortcuts(): void {
    shortcutsFromKey = true;
    pauseView = 'shortcuts';
    pause();
  }

  function closeShortcuts(): void {
    if (shortcutsFromKey) resume();
    else pauseView = 'menu';
  }

  onMount(() => {
    if (!session.game) {
      navigate('home', { replace: true });
      return;
    }
    if (!session.paused) resume();
    void startTourIfNew();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushSave);
  });

  // The screen stays on only while the game is actually being played.
  $effect(() => {
    keepScreenOn(settings.keepAwake && !session.paused && session.game?.status === 'playing');
  });

  onDestroy(() => {
    keepScreenOn(false);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', flushSave);
    suspend();
  });
</script>

<svelte:window onkeydown={onKeydown} />

{#if game && progress}
  <PrintSheet puzzle={game.puzzle} {title} />

  <main
    class="game"
    class:touring={tour.step !== null}
    class:nine={geometryOf(game.puzzle).digits.length === 9}
  >
    <div class="header">
      <ScreenHeader {title} onback={() => navigate('home', { replace: true })}>
        {#snippet actions()}
          <IconButton label={t('game.tools')} onclick={() => (toolsOpen = true)}>
            <Wrench />
          </IconButton>
          <IconButton label={t('game.pause')} onclick={openPause}><Pause /></IconButton>
        {/snippet}
      </ScreenHeader>
    </div>

    <div class="info">
      {#if settings.showTimer}
        <span class="stat">
          <Timer size={18} aria-hidden="true" />
          <span class="visually-hidden">{t('game.time')}</span>
          <span class="time">{formatDuration(game.elapsedMs)}</span>
          {#if target !== null}
            <span class="target">{t('game.target', { time: formatDuration(target) })}</span>
          {/if}
        </span>
      {/if}
      <span class="stat progress">
        <progress max="1" value={ratio} aria-label={t('game.progress')}></progress>
        <span aria-hidden="true">{percent}</span>
      </span>
      {#if !onCompletion}
        <span class="stat" class:alert={game.mistakes > 0}>
          <Heart size={18} aria-hidden="true" />
          {t('game.mistakes')}:
          {game.mistakes}{game.rules.mistakeLimit === null ? '' : `/${game.rules.mistakeLimit}`}
        </span>
      {/if}
    </div>

    <!-- Always present so screen readers announce each tip; empty outside the first game. -->
    <div class="visually-hidden" role="status">{tour.step ? t(`tour.${tour.step}`) : ''}</div>
    {#if tour.step}
      <div class="tip">
        <!-- Read once, through the status region above. -->
        <p aria-hidden="true">{t(`tour.${tour.step}`)}</p>
        <div class="tip-actions">
          <button type="button" class="skip" onclick={() => void endTour()}>
            {t('tour.skip')}
          </button>
          <button type="button" class="next" onclick={nextTip}>
            {tour.step === TOUR_STEPS.at(-1) ? t('tour.done') : t('tour.next')}
          </button>
        </div>
      </div>
    {/if}

    <div class="board">
      <Board
        {game}
        noteStyle={settings.noteStyle}
        selected={session.selected}
        group={session.group}
        hidden={session.paused}
        highlightPeers={settings.highlightPeers}
        highlightSame={settings.highlightSameNumber}
        showMistakes={!onCompletion || session.revealMistakes}
        sameDigit={activeDigit()}
        area={session.hintArea}
        notesCheck={session.notesCheck}
        onselect={tapCell}
        onselectgroup={selectGroup}
      />
    </div>

    <div class="controls">
      <ActionBar
        canUndo={game.undo.length > 0}
        canRedo={game.redo.length > 0}
        notesMode={!session.notesMode
          ? 'off'
          : settings.noteStyle === 'grid'
            ? 'on'
            : session.cornerNotes
              ? 'corner'
              : 'centre'}
        hintsLeft={hintsRemaining(game)}
        onundo={undoMove}
        onredo={redoMove}
        onnotes={toggleNotesMode}
        onhint={requestHint}
        onerase={requestErase}
        oncolor={settings.cellColors ? colorSelected : null}
      />
      <NumberPad
        {progress}
        digits={geometryOf(game.puzzle).digits}
        {current}
        disabled={!numberFirst && !selectedIsEditable()}
        picking={numberFirst}
        ondigit={pressPadDigit}
      />
    </div>
  </main>

  <Dialog
    open={session.paused}
    title={pauseView === 'menu'
      ? t('pause.title')
      : pauseView === 'shortcuts'
        ? t('shortcuts.title')
        : pauseView === 'restart'
          ? t('confirm.restart.title')
          : t('confirm.quit.title')}
    description={pauseView === 'restart'
      ? t('confirm.restart.body')
      : pauseView === 'quit'
        ? t('confirm.quit.body')
        : undefined}
    oncancel={() =>
      pauseView === 'menu'
        ? resume()
        : pauseView === 'shortcuts'
          ? closeShortcuts()
          : (pauseView = 'menu')}
  >
    {#if pauseView === 'menu'}
      <Button variant="primary" onclick={resume}>{t('pause.resume')}</Button>
      <Button variant="secondary" onclick={() => void sharePuzzle()}>
        {t('pause.share')}
      </Button>
      {#if canPrint}
        <Button variant="secondary" onclick={() => window.print()}>{t('pause.print')}</Button>
      {/if}
      {#if hasKeyboardPointer}
        <Button
          variant="secondary"
          onclick={() => {
            shortcutsFromKey = false;
            pauseView = 'shortcuts';
          }}
        >
          {t('pause.shortcuts')}
        </Button>
      {/if}
      <Button variant="secondary" onclick={() => navigate('settings')}>
        {t('pause.settings')}
      </Button>
      <Button variant="danger" onclick={() => (pauseView = 'restart')}>
        {t('pause.restart')}
      </Button>
      <Button variant="danger" onclick={() => (pauseView = 'quit')}>{t('pause.quit')}</Button>
    {:else if pauseView === 'shortcuts'}
      <dl class="shortcuts">
        {#each shortcuts as shortcut (shortcut.action)}
          <div>
            <dt>
              {#each shortcut.keys as keys, i (keys)}
                {#if i > 0}<span class="or">·</span>{/if}<kbd>{keys}</kbd>
              {/each}
            </dt>
            <dd>{shortcut.action}</dd>
          </div>
        {/each}
      </dl>
      <Button variant="primary" onclick={closeShortcuts}>
        {shortcutsFromKey ? t('pause.resume') : t('common.back')}
      </Button>
    {:else if pauseView === 'restart'}
      <Button variant="primary" onclick={restart}>{t('confirm.restart.action')}</Button>
      <Button variant="secondary" onclick={() => (pauseView = 'menu')}>{t('common.cancel')}</Button>
    {:else}
      <Button variant="primary" onclick={() => void quit()}>{t('confirm.quit.action')}</Button>
      <Button variant="secondary" onclick={() => (pauseView = 'menu')}>{t('common.cancel')}</Button>
    {/if}
  </Dialog>

  <!-- Game tools: unlike the pause menu, the board stays visible and the time keeps running. -->
  <Dialog open={toolsOpen} title={t('game.tools')} oncancel={() => (toolsOpen = false)}>
    <Button variant="secondary" onclick={() => useTool(fillNotes)}>{t('pause.fillNotes')}</Button>
    <Button variant="secondary" onclick={() => useTool(reviewNotes)}>
      {t('pause.checkNotes')}
    </Button>
    {#if onCompletion}
      <Button variant="secondary" onclick={() => useTool(checkBoard)}>{t('pause.check')}</Button>
    {/if}
    <Button variant="secondary" onclick={() => useTool(placeBookmark)}>
      {t('tools.setBookmark')}
    </Button>
    {#if canGoToBookmark(game)}
      <Button variant="secondary" onclick={() => useTool(returnToBookmark)}>
        {t('tools.backToBookmark')}
      </Button>
    {/if}
    <Button variant="secondary" onclick={() => useTool(backToCorrect)}>
      {t('tools.backToCorrect')}
    </Button>
    {#if hasColors(game)}
      <Button variant="secondary" onclick={() => useTool(clearAllColors)}>
        {t('pause.clearColors')}
      </Button>
    {/if}
    <Button variant="text" onclick={() => (toolsOpen = false)}>{t('common.cancel')}</Button>
  </Dialog>

  <Dialog
    open={confirming !== null}
    title={confirming === 'hint' ? t('confirm.hint.title') : t('confirm.erase.title')}
    oncancel={() => (confirming = null)}
  >
    <Button variant="primary" onclick={confirmAction}>
      {confirming === 'hint' ? t('confirm.hint.action') : t('confirm.erase.action')}
    </Button>
    <Button variant="secondary" onclick={() => (confirming = null)}>{t('common.cancel')}</Button>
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

  .progress progress {
    width: 4rem;
    height: 0.375rem;
    border: none;
    border-radius: var(--radius-pill);
    background: var(--color-surface-secondary);
    overflow: hidden;
    appearance: none;
  }

  .progress progress::-webkit-progress-bar {
    background: var(--color-surface-secondary);
  }

  .progress progress::-webkit-progress-value {
    background: var(--color-primary);
  }

  .progress progress::-moz-progress-bar {
    background: var(--color-primary);
  }

  .stat.alert {
    color: var(--color-error);
  }

  .time {
    font-variant-numeric: tabular-nums;
    color: var(--color-text-primary);
    font-weight: 500;
  }

  .shortcuts {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
  }

  .shortcuts div {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-1) var(--space-3);
  }

  .shortcuts dt {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1);
  }

  .shortcuts dd {
    margin: 0;
    color: var(--color-text-secondary);
  }

  .or {
    color: var(--color-text-secondary);
  }

  kbd {
    padding: 0 var(--space-1);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-bar);
    background: var(--color-surface-secondary);
    font-family: inherit;
    font-size: var(--text-secondary);
    font-weight: 600;
    white-space: nowrap;
  }

  /* The tip row exists only during the guided first game, so other games keep their spacing. */
  .game.touring {
    grid-template-areas: 'header' 'info' 'tip' 'board' 'controls';
    grid-template-rows: auto auto auto auto 1fr;
  }

  .tip p {
    margin: 0;
  }

  .tip {
    grid-area: tip;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-small);
    background: var(--color-primary-light);
    color: var(--color-text-primary);
  }

  .tip-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }

  .tip button {
    min-height: var(--target-min);
    padding: 0 var(--space-4);
    border: none;
    border-radius: var(--radius-key);
    background: transparent;
    color: var(--color-primary-dark);
    font-weight: 600;
    cursor: pointer;
  }

  .tip .next {
    background: var(--color-primary);
    color: var(--color-on-primary);
  }

  .target {
    font-size: var(--text-secondary);
    font-variant-numeric: tabular-nums;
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

  /*
   * Narrow phones: nine keys in one row would be under 44 px wide, so they go in two
   * rows (5 + 4), and the board leaves room for the second row (one key and a gap).
   */
  @media (max-width: 31rem) {
    .game.nine .controls {
      --pad-columns: 5;
    }

    .game.nine .board {
      width: min(100% * var(--board-fill), 34rem * var(--board-scale), 100dvh - 22.5rem);
    }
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

    .game.touring {
      grid-template-areas: 'header header' 'board info' 'board tip' 'board controls';
      grid-template-rows: auto auto auto 1fr;
    }

    .board {
      width: min((100dvh - 6rem) * var(--board-fill), 100vw - 28rem, 45rem * var(--board-scale));
      align-self: start;
    }

    .controls {
      --pad-columns: 3;
      /* Three rows of keys share the height left under the info row and actions. */
      --pad-key-height: clamp(var(--target-min), (100dvh - 15rem) / 3, 5.5rem);
    }
  }
</style>
