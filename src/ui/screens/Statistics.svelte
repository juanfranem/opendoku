<script lang="ts">
  import { ChevronRight } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { achievements } from '../../domain/achievements';
  import { DIFFICULTIES, type Difficulty } from '../../domain/difficulty';
  import type { GameRecord } from '../../domain/records';
  import {
    computeStats,
    gamesPerWeek,
    recentWinTimes,
    stuckTechniques,
  } from '../../domain/statistics';
  import type { Technique } from '../../domain/solver/techniques';
  import { getLocale, t, tCount } from '../../i18n/index.svelte';
  import { goBack, navigate } from '../../router.svelte';
  import { learnTarget } from '../../stores/learn.svelte';
  import { allRecords } from '../../storage/repositories';
  import Achievement from '../components/Achievement.svelte';
  import BarChart from '../components/BarChart.svelte';
  import Card from '../components/Card.svelte';
  import ChoiceGroup from '../components/ChoiceGroup.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';
  import { capitalizeFirst, formatDuration } from '../format';

  let records: GameRecord[] = $state.raw([]);
  let loaded = $state(false);
  let filter: Difficulty | 'all' = $state('all');

  onMount(async () => {
    records = await allRecords();
    loaded = true;
  });

  const difficulty = $derived(filter === 'all' ? undefined : filter);
  // Achievements cover every game, whatever the difficulty filter.
  const badges = $derived(achievements(records));
  const unlockedCount = $derived(badges.filter((a) => a.unlocked).length);
  const stats = $derived(computeStats(records, difficulty));
  const percent = $derived(new Intl.NumberFormat(getLocale(), { style: 'percent' }));
  const time = (ms: number | null) => (ms === null ? '—' : formatDuration(ms));

  const shortDate = $derived(
    new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'short' }),
  );
  const winTimes = $derived(
    recentWinTimes(records, difficulty).map((p) => ({
      ...p,
      label: shortDate.format(new Date(p.key)),
      valueLabel: formatDuration(p.value),
    })),
  );
  const weekly = $derived(
    gamesPerWeek(records, new Date(), difficulty).map((p) => {
      const [y, m, d] = p.key.split('-').map(Number) as [number, number, number];
      return {
        ...p,
        label: shortDate.format(new Date(y, m - 1, d)),
        valueLabel: tCount('stats.chart.games', p.value),
      };
    }),
  );

  const stuck = $derived(stuckTechniques(records, difficulty));

  function openLesson(technique: Technique): void {
    learnTarget.technique = technique;
    navigate('learn');
  }

  const tiles = $derived([
    { label: t('stats.played'), value: String(stats.played) },
    { label: t('stats.won'), value: String(stats.won) },
    {
      label: t('stats.winRate'),
      value: stats.winRate === null ? '—' : percent.format(stats.winRate),
    },
    { label: t('stats.bestTime'), value: time(stats.bestMs) },
    { label: t('stats.averageTime'), value: time(stats.averageMs) },
    { label: t('stats.totalTime'), value: formatDuration(stats.totalMs) },
    { label: t('stats.currentStreak'), value: String(stats.currentStreak) },
    { label: t('stats.bestStreak'), value: String(stats.bestStreak) },
    { label: t('stats.hints'), value: String(stats.hintsUsed) },
    { label: t('stats.mistakes'), value: String(stats.mistakes) },
  ]);
</script>

<main class="screen">
  <ScreenHeader title={t('stats.title')} onback={() => goBack()} />

  <ChoiceGroup
    legend={t('stats.filter')}
    value={filter}
    options={[
      { value: 'all', label: t('stats.all') },
      ...DIFFICULTIES.map((d) => ({ value: d, label: t(`difficulty.${d}`) })),
    ]}
    onchange={(value) => (filter = value)}
  />

  {#if !loaded}
    <!-- Avoid flashing the empty state while records load. -->
  {:else if stats.played === 0}
    <p class="empty">{t('stats.empty')}</p>
  {:else}
    <dl class="tiles">
      {#each tiles as tile (tile.label)}
        <Card>
          <div class="tile">
            <dt>{tile.label}</dt>
            <dd>{tile.value}</dd>
          </div>
        </Card>
      {/each}
    </dl>
    {#if winTimes.length}
      <Card>
        <BarChart
          title={t('stats.chart.times')}
          bars={winTimes}
          labelHeader={t('stats.chart.date')}
          valueHeader={t('stats.chart.time')}
          format={formatDuration}
        />
      </Card>
    {/if}
    <Card>
      <BarChart
        title={t('stats.chart.weekly')}
        bars={weekly}
        labelHeader={t('stats.chart.week')}
        valueHeader={t('stats.played')}
        format={String}
      />
    </Card>
    {#if stuck.length}
      <section class="stuck" aria-labelledby="stuck-title">
        <h2 id="stuck-title">{t('stats.stuck.title')}</h2>
        <Card>
          <p class="description">{t('stats.stuck.description')}</p>
          <ul>
            {#each stuck as item (item.technique)}
              <li>
                <button type="button" onclick={() => openLesson(item.technique)}>
                  <span class="name">
                    {capitalizeFirst(t(`technique.${item.technique}`), getLocale())}
                  </span>
                  <span class="count">{tCount('stats.stuck.hints', item.hints)}</span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </li>
            {/each}
          </ul>
        </Card>
      </section>
    {/if}
  {/if}

  {#if loaded}
    <section class="achievements" aria-labelledby="achievements-title">
      <h2 id="achievements-title">
        {t('achievements.title')}
        <span class="count">
          {t('achievements.count', { unlocked: unlockedCount, total: badges.length })}
        </span>
      </h2>
      <Card>
        <ul>
          {#each badges as badge (badge.id)}
            <li><Achievement achievement={badge} /></li>
          {/each}
        </ul>
      </Card>
    </section>
  {/if}
</main>

<style>
  .stuck h2 {
    margin-bottom: var(--space-3);
    font-size: var(--text-section);
  }

  .stuck .description {
    margin: 0 0 var(--space-2);
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
  }

  .stuck ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .stuck li + li {
    border-top: 1px solid var(--color-border);
  }

  .stuck button {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--target-min);
    padding: var(--space-2) 0;
    border: none;
    background: none;
    color: var(--color-text-primary);
    font: inherit;
    text-align: start;
    cursor: pointer;
  }

  .stuck .name {
    flex: 1;
    font-weight: 600;
  }

  .stuck .count {
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
    font-variant-numeric: tabular-nums;
  }

  .achievements h2 {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: var(--space-3);
    font-size: var(--text-section);
  }

  .achievements .count {
    color: var(--color-text-secondary);
    font-family: var(--font-body);
    font-size: var(--text-secondary);
    font-weight: 500;
  }

  .achievements ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
    gap: var(--space-4) var(--space-6);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    width: min(100%, 40rem);
    margin: 0 auto;
    padding: var(--space-4) var(--space-4) var(--space-8);
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
    gap: var(--space-3);
    margin: 0;
  }

  .tile {
    display: flex;
    flex-direction: column-reverse;
    gap: var(--space-1);
  }

  dt {
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
  }

  dd {
    margin: 0;
    font-family: var(--font-heading);
    font-size: var(--text-section);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .empty {
    margin: var(--space-8) 0;
    color: var(--color-text-secondary);
    text-align: center;
  }
</style>
