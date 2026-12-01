<script lang="ts">
  import {
    ChartNoAxesColumn,
    Check,
    GraduationCap,
    Layers,
    Play,
    Plus,
    Settings,
    Trophy,
  } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { completedDailyDates, localDateKey, weeklyChallenge } from '../../domain/daily';
  import { progressRatio, slotOf, type GameState } from '../../domain/game';
  import { getLocale, t } from '../../i18n/index.svelte';
  import { navigate } from '../../router.svelte';
  import { allRecords } from '../../storage/repositories';
  import { dismissBackupReminder, downloadBackup, isBackupReminderDue } from '../../stores/data';
  import { resumeSaved, savedGames, session } from '../../stores/game.svelte';
  import Button from '../components/Button.svelte';
  import Dialog from '../components/Dialog.svelte';
  import Logo from '../components/Logo.svelte';
  import { formatDuration } from '../format';

  const saved = $derived(session.game?.status === 'playing' ? session.game : null);
  let dailyDone = $state(false);
  let remindBackup = $state(false);
  let listOpen = $state(false);

  /** Every unfinished game, most recently played first (D-021). */
  const games = $derived(savedGames());
  const percent = $derived(new Intl.NumberFormat(getLocale(), { style: 'percent' }));

  /** "Expert · Diagonal", "Daily challenge · Hard", "Your puzzle · Medium"… */
  function title(game: GameState): string {
    const level = t(`difficulty.${game.puzzle.difficulty}`);
    const kind =
      game.source.kind === 'daily'
        ? t('home.dailyChallenge')
        : game.source.kind === 'dailyPractice'
          ? t('saved.practice')
          : game.source.kind === 'weekly'
            ? t('weekly.title', { number: weeklyChallenge(game.source.week).number })
            : game.source.kind === 'custom'
              ? t('saved.custom')
              : game.source.kind === 'drill'
                ? t('saved.drill', { technique: t(`technique.${game.source.technique}`) })
                : null;
    if (kind) return `${kind} · ${level}`;
    return game.puzzle.variant ? `${level} · ${t(`variant.${game.puzzle.variant}`)}` : level;
  }

  onMount(async () => {
    void isBackupReminderDue().then((due) => (remindBackup = due));
    dailyDone = completedDailyDates(await allRecords()).has(localDateKey(new Date()));
  });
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
      {#if games.length > 1}
        <Button variant="secondary" onclick={() => (listOpen = true)}>
          {#snippet icon()}<Layers size={20} />{/snippet}
          {t('home.savedGames', { count: games.length })}
        </Button>
      {/if}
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
    <Button variant="secondary" onclick={() => navigate('daily')}>
      {#snippet icon()}<Trophy size={20} />{/snippet}
      {t('home.dailyChallenge')}
      {#if dailyDone}
        <span class="badge"><Check size={14} aria-hidden="true" />{t('home.dailyDone')}</span>
      {/if}
    </Button>
    <Button variant="secondary" onclick={() => navigate('statistics')}>
      {#snippet icon()}<ChartNoAxesColumn size={20} />{/snippet}
      {t('home.statistics')}
    </Button>
    <Button variant="secondary" onclick={() => navigate('learn')}>
      {#snippet icon()}<GraduationCap size={20} />{/snippet}
      {t('home.learn')}
    </Button>
    <Button variant="secondary" onclick={() => navigate('settings')}>
      {#snippet icon()}<Settings size={20} />{/snippet}
      {t('home.settings')}
    </Button>
  </nav>

  {#if remindBackup}
    <section class="reminder" aria-labelledby="backup-reminder">
      <p id="backup-reminder">{t('home.backupReminder')}</p>
      <div class="reminder-actions">
        <Button
          variant="text"
          onclick={() => {
            remindBackup = false;
            void dismissBackupReminder();
          }}
        >
          {t('home.backupReminder.dismiss')}
        </Button>
        <Button
          variant="text"
          onclick={() => {
            remindBackup = false;
            void downloadBackup();
          }}
        >
          {t('settings.export')}
        </Button>
      </div>
    </section>
  {/if}
</main>

<Dialog open={listOpen} title={t('saved.title')} oncancel={() => (listOpen = false)}>
  <ul class="saved">
    {#each games as game (slotOf(game))}
      <li>
        <Button
          variant="secondary"
          onclick={() => {
            listOpen = false;
            resumeSaved(slotOf(game));
          }}
        >
          <span class="stack">
            {title(game)}
            <small>
              {t('saved.detail', {
                time: formatDuration(game.elapsedMs),
                percent: percent.format(progressRatio(game)),
              })}
            </small>
          </span>
        </Button>
      </li>
    {/each}
  </ul>
  <Button variant="text" onclick={() => (listOpen = false)}>{t('common.cancel')}</Button>
</Dialog>

<style>
  .saved {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 0 var(--space-2);
    border-radius: var(--radius-pill);
    background: var(--color-primary-light);
    color: var(--color-primary-dark);
    font-size: var(--text-secondary);
    font-weight: 600;
  }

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

  .reminder {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: min(100%, 22rem);
    padding: var(--space-4);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-card);
    color: var(--color-text-secondary);
  }

  .reminder p {
    margin: 0;
  }

  .reminder-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-2);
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
