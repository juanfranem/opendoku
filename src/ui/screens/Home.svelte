<script lang="ts">
  import { Play, Plus, Settings } from '@lucide/svelte';
  import { t } from '../../i18n/index.svelte';
  import { navigate } from '../../router.svelte';
  import { session } from '../../stores/game.svelte';
  import Button from '../components/Button.svelte';
  import Logo from '../components/Logo.svelte';
  import { formatDuration } from '../format';

  const saved = $derived(session.game?.status === 'playing' ? session.game : null);
</script>

<main class="home">
  <header class="identity">
    <Logo />
    <h1>{t('app.name')}</h1>
    <p class="tagline">{t('app.tagline')}</p>
  </header>

  <nav class="actions">
    {#if saved}
      <Button variant="primary" onclick={() => navigate('game')}>
        {#snippet icon()}<Play size={20} />{/snippet}
        <span class="stack">
          {t('home.continue')}
          <small>
            {t('home.continueDetail', {
              difficulty: t(`difficulty.${saved.puzzle.difficulty}`),
              time: formatDuration(saved.elapsedMs),
            })}
          </small>
        </span>
      </Button>
      <Button variant="secondary" onclick={() => navigate('difficulty')}>
        {#snippet icon()}<Plus size={20} />{/snippet}
        {t('home.newGame')}
      </Button>
    {:else}
      <Button variant="primary" onclick={() => navigate('difficulty')}>
        {#snippet icon()}<Play size={20} />{/snippet}
        {t('home.play')}
      </Button>
    {/if}
    <Button variant="secondary" onclick={() => navigate('settings')}>
      {#snippet icon()}<Settings size={20} />{/snippet}
      {t('home.settings')}
    </Button>
  </nav>
</main>

<style>
  .home {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-8);
    min-height: 100dvh;
    padding: var(--space-6) var(--space-4);
  }

  .identity {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    text-align: center;
  }

  h1 {
    font-size: var(--text-title);
    font-weight: 700;
  }

  .tagline {
    margin: 0;
    color: var(--color-text-secondary);
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: min(100%, 22rem);
  }

  .stack {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    line-height: 1.2;
  }

  small {
    font-size: var(--text-secondary);
    font-weight: 400;
    opacity: 0.85;
  }
</style>
