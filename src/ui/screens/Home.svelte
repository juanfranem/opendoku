<script lang="ts">
  import { ChartNoAxesColumn, Play, Settings, Trophy } from '@lucide/svelte';
  import { t } from '../../i18n/index.svelte';
  import Button from '../components/Button.svelte';
  import Logo from '../components/Logo.svelte';
</script>

<main class="home">
  <header class="identity">
    <Logo />
    <h1>{t('app.name')}</h1>
    <p class="tagline">{t('app.tagline')}</p>
  </header>

  <nav class="actions">
    <Button variant="primary" disabled>
      {#snippet icon()}<Play size={20} />{/snippet}
      {t('home.play')}
    </Button>
    <Button variant="secondary" disabled>
      {#snippet icon()}<Trophy size={20} />{/snippet}
      {t('home.dailyChallenge')}
    </Button>
    <Button variant="secondary" disabled>
      {#snippet icon()}<ChartNoAxesColumn size={20} />{/snippet}
      {t('home.statistics')}
    </Button>
    <Button variant="secondary" disabled>
      {#snippet icon()}<Settings size={20} />{/snippet}
      {t('home.settings')}
    </Button>
  </nav>

  <p class="status">{t('app.comingSoon')}</p>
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

  .tagline,
  .status {
    margin: 0;
    color: var(--color-text-secondary);
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: min(100%, 22rem);
  }
</style>
