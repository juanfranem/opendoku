<script lang="ts">
  import { onMount } from 'svelte';
  import {
    SHARE_KEY,
    customPuzzle,
    readGivens,
    readTargetTime,
    readVariant,
  } from './domain/custom';
  import { formatDuration } from './ui/format';
  import type { Puzzle } from './domain/generator';
  import { t } from './i18n/index.svelte';
  import { navigate, router } from './router.svelte';
  import { initGameSession, savedGameIn, session, startCustomGame } from './stores/game.svelte';
  import { showToast } from './stores/toast.svelte';
  import Button from './ui/components/Button.svelte';
  import Dialog from './ui/components/Dialog.svelte';
  import { prefillAll } from './stores/puzzles';
  import { initPwa } from './stores/pwa.svelte';
  import { initSettings } from './stores/settings.svelte';
  import Notices from './ui/components/Notices.svelte';
  import Difficulty from './ui/screens/Difficulty.svelte';
  import Game from './ui/screens/Game.svelte';
  import Home from './ui/screens/Home.svelte';
  import Results from './ui/screens/Results.svelte';
  import Settings from './ui/screens/Settings.svelte';
  import Daily from './ui/screens/Daily.svelte';
  import Statistics from './ui/screens/Statistics.svelte';
  import Learn from './ui/screens/Learn.svelte';

  let ready = $state(false);
  /** Puzzle from a share link, waiting for the player to accept it. */
  let shared: Puzzle | null = $state(null);
  /** Time to beat from a "Beat my time" link (ms). */
  let sharedTarget: number | null = $state(null);

  /**
   * Opens `#puzzle=<81 digits>[&time=<seconds>]` links, then removes the hash so
   * a reload does not reopen it.
   */
  function openSharedLink(): void {
    if (!location.hash.startsWith(`#${SHARE_KEY}=`)) return;
    const givens = readGivens(location.hash, readVariant(location.hash));
    sharedTarget = readTargetTime(location.hash);
    history.replaceState(history.state, '', location.pathname + location.search);
    const result = givens ? customPuzzle(givens, readVariant(location.hash)) : null;
    if (result?.ok) shared = result.puzzle;
    else showToast(t('shared.invalid'));
  }

  /** App shortcuts on the installed icon: `#open=play` and `#open=daily` (see vite.config.ts). */
  function openShortcut(): void {
    const target = /^#open=(play|daily)$/.exec(location.hash)?.[1];
    if (!target) return;
    history.replaceState(history.state, '', location.pathname + location.search);
    if (target === 'daily') navigate('daily');
    else if (session.game?.status === 'playing') navigate('game');
  }

  function onHashChange(): void {
    openSharedLink();
    openShortcut();
  }

  function playShared(): void {
    const puzzle = shared;
    shared = null;
    if (puzzle) void startCustomGame(puzzle, sharedTarget);
  }

  onMount(async () => {
    initPwa();
    await Promise.all([initSettings(), initGameSession()]);
    ready = true;
    onHashChange();
    window.addEventListener('hashchange', onHashChange);
    // Pre-generate puzzles once the first screen is on display.
    setTimeout(() => void prefillAll(), 1000);
  });
</script>

{#if ready}
  {#if router.screen === 'home'}
    <Home />
  {:else if router.screen === 'difficulty'}
    <Difficulty />
  {:else if router.screen === 'game'}
    <Game />
  {:else if router.screen === 'results'}
    <Results />
  {:else if router.screen === 'settings'}
    <Settings />
  {:else if router.screen === 'statistics'}
    <Statistics />
  {:else if router.screen === 'daily'}
    <Daily />
  {:else if router.screen === 'learn'}
    <Learn />
  {/if}
{/if}

{#if shared}
  <Dialog
    open
    title={t('shared.title')}
    description={[
      t('shared.body', { difficulty: t(`difficulty.${shared.difficulty}`) }),
      sharedTarget === null ? '' : t('shared.target', { time: formatDuration(sharedTarget) }),
      savedGameIn('custom') ? t('confirm.replace.custom') : '',
    ]
      .filter(Boolean)
      .join(' ')}
    oncancel={() => (shared = null)}
  >
    <Button variant="primary" disabled={session.loading} onclick={playShared}>
      {t('custom.play')}
    </Button>
    <Button variant="secondary" onclick={() => (shared = null)}>{t('common.cancel')}</Button>
  </Dialog>
{/if}

<Notices />
<div class="visually-hidden" aria-live="polite" role="status">{session.announcement}</div>
