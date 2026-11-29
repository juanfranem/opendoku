<script lang="ts">
  import { onMount } from 'svelte';
  import { router } from './router.svelte';
  import { initGameSession, session } from './stores/game.svelte';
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

  let ready = $state(false);

  onMount(async () => {
    initPwa();
    await Promise.all([initSettings(), initGameSession()]);
    ready = true;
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
  {/if}
{/if}

<Notices />
<div class="visually-hidden" aria-live="polite" role="status">{session.announcement}</div>
