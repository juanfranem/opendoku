<script lang="ts">
  import { Clapperboard, House, Plus, Share2, Swords, Trophy } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { shareLink as puzzleLink } from '../../domain/custom';
  import { t } from '../../i18n/index.svelte';
  import { navigate } from '../../router.svelte';
  import { renderResultCard, shareLink, shareResult } from '../../share/share';
  import { session } from '../../stores/game.svelte';
  import { showToast } from '../../stores/toast.svelte';
  import Achievement from '../components/Achievement.svelte';
  import Button from '../components/Button.svelte';
  import Card from '../components/Card.svelte';
  import Replay from '../components/Replay.svelte';
  import { formatDuration } from '../format';

  const result = $derived(session.lastResult);
  // Rendered ahead of time so sharing starts right inside the tap.
  let card: Blob | null = null;
  let replaying = $state(false);

  onMount(() => {
    if (!session.lastResult) {
      navigate('home', { replace: true });
      return;
    }
    renderResultCard(session.lastResult.record)
      .then((blob) => (card = blob))
      .catch(() => (card = null));
  });

  /** Against a "Beat my time" link, in whole seconds (the link's precision). */
  const challenge = $derived.by(() => {
    const record = result?.record;
    if (!record || record.result !== 'won' || record.source.kind !== 'custom') return null;
    const target = record.source.target;
    if (target === undefined) return null;
    const diff = Math.round(record.elapsedMs / 1000) - Math.round(target / 1000);
    const time = formatDuration(Math.abs(diff) * 1000);
    if (diff < 0) return t('results.beat', { time });
    return diff === 0 ? t('results.matched') : t('results.missed', { time });
  });

  async function challengeFriend(): Promise<void> {
    if (!result) return;
    const { puzzle } = result.game;
    const url = puzzleLink(
      puzzle.givens,
      location.origin + location.pathname,
      result.record.elapsedMs,
      puzzle.variant ?? 'classic',
    );
    const text = t('share.challengeText', { time: formatDuration(result.record.elapsedMs) });
    const outcome = await shareLink(url, text);
    if (outcome === 'copied') showToast(t('share.linkCopied'));
    else if (outcome === 'failed') showToast(t('share.failed'));
  }

  async function share(): Promise<void> {
    if (!result) return;
    const outcome = await shareResult(result.record, card);
    if (outcome === 'copied') showToast(t('share.copied'));
    else if (outcome === 'failed') showToast(t('share.failed'));
  }
</script>

{#if result}
  {@const { record, personalBest, achievements } = result}
  <main class="results">
    <header>
      {#if record.result === 'won'}
        <span class="badge won" aria-hidden="true"><Trophy size={36} /></span>
        <h1>{t('results.won')}</h1>
      {:else}
        <h1>{t('results.lost')}</h1>
        <p>{t('results.lostBody')}</p>
      {/if}
      {#if personalBest}<p class="best">{t('results.personalBest')}</p>{/if}
      {#if challenge}<p class="best">{challenge}</p>{/if}
    </header>

    <Card elevated>
      <dl>
        <div>
          <dt>{t('results.time')}</dt>
          <dd>{formatDuration(record.elapsedMs)}</dd>
        </div>
        <div>
          <dt>{t('results.difficulty')}</dt>
          <dd>{t(`difficulty.${record.difficulty}`)}</dd>
        </div>
        <div>
          <dt>{t('results.mistakes')}</dt>
          <dd>{record.mistakes}</dd>
        </div>
        <div>
          <dt>{t('results.hints')}</dt>
          <dd>{record.hintsUsed}</dd>
        </div>
      </dl>
    </Card>

    {#if achievements.length}
      <Card>
        <section class="unlocked" aria-labelledby="unlocked-title">
          <h2 id="unlocked-title">{t('achievements.unlocked')}</h2>
          <ul>
            {#each achievements as id (id)}
              <li><Achievement achievement={{ id }} /></li>
            {/each}
          </ul>
        </section>
      </Card>
    {/if}

    <nav class="actions">
      <Button variant="primary" onclick={() => navigate('difficulty', { replace: true })}>
        {#snippet icon()}<Plus size={20} />{/snippet}
        {t('results.newGame')}
      </Button>
      <Button variant="secondary" onclick={() => navigate('home', { replace: true })}>
        {#snippet icon()}<House size={20} />{/snippet}
        {t('results.home')}
      </Button>
      {#if record.result === 'won'}
        <Button variant="text" onclick={() => void challengeFriend()}>
          {#snippet icon()}<Swords size={18} />{/snippet}
          {t('results.challenge')}
        </Button>
      {/if}
      <Button variant="text" onclick={() => void share()}>
        {#snippet icon()}<Share2 size={18} />{/snippet}
        {t('results.share')}
      </Button>
      {#if result.game.undo.length}
        <Button variant="text" onclick={() => (replaying = true)}>
          {#snippet icon()}<Clapperboard size={18} />{/snippet}
          {t('results.replay')}
        </Button>
      {/if}
    </nav>
    <Replay game={result.game} open={replaying} onclose={() => (replaying = false)} />
  </main>
{/if}

<style>
  .results {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--space-6);
    width: min(100%, 24rem);
    min-height: 100dvh;
    margin: 0 auto;
    padding: var(--space-6) var(--space-4);
  }

  header {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    text-align: center;
  }

  h1 {
    font-size: var(--text-title);
    font-weight: 700;
  }

  p {
    margin: 0;
    color: var(--color-text-secondary);
  }

  .best {
    color: var(--color-primary);
    font-weight: 600;
  }

  .badge {
    display: grid;
    place-items: center;
    width: 4.5rem;
    height: 4.5rem;
    border-radius: 50%;
    background: var(--color-primary-light);
    color: var(--color-primary);
    animation: celebrate 600ms var(--ease-out);
  }

  dl {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-4);
    margin: 0;
  }

  dt {
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
  }

  dd {
    margin: 0;
    font-size: var(--text-subtitle);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .unlocked h2 {
    margin-bottom: var(--space-3);
    color: var(--color-primary-dark);
    font-size: var(--text-body);
    font-weight: 600;
  }

  .unlocked ul {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  @keyframes celebrate {
    from {
      opacity: 0;
      transform: scale(0.5) rotate(-12deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .badge {
      animation: none;
    }
  }
</style>
