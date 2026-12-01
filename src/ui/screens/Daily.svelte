<script lang="ts">
  import { CalendarRange, Check, ChevronLeft, ChevronRight, Flame, Play } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import {
    completedDailyDates,
    dailyChallenge,
    dailyStreak,
    localDateKey,
    weeklyChallenge,
  } from '../../domain/daily';
  import type { GameRecord } from '../../domain/records';
  import { getLocale, t, tCount } from '../../i18n/index.svelte';
  import { goBack } from '../../router.svelte';
  import { allRecords } from '../../storage/repositories';
  import {
    resumeSaved,
    savedGameIn,
    session,
    startDailyGame,
    startWeeklyGame,
  } from '../../stores/game.svelte';
  import Button from '../components/Button.svelte';
  import Card from '../components/Card.svelte';
  import Dialog from '../components/Dialog.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';
  import { capitalizeFirst, formatDuration } from '../format';

  const today = localDateKey(new Date());
  const challenge = dailyChallenge(today);
  const weekly = weeklyChallenge(today);

  let records: GameRecord[] = $state.raw([]);
  let loaded = $state(false);
  // Which challenge would replace an unfinished one of an earlier day or week.
  let confirmReplace: 'daily' | 'weekly' | null = $state(null);
  // Past day picked in the calendar for practice, waiting for confirmation.
  let practiceDate: Date | null = $state(null);
  // Month shown in the history calendar (first day of month).
  let month = $state(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  onMount(async () => {
    records = await allRecords();
    loaded = true;
  });

  const completed = $derived(completedDailyDates(records));
  const streak = $derived(dailyStreak(completed, today));
  const todayRecord = $derived(
    records.find((r) => r.result === 'won' && r.source.kind === 'daily' && r.source.date === today),
  );
  // Daily challenges and practice replays each have their own saved game (D-021).
  const savedDaily = $derived(savedGameIn('daily'));
  const savedPractice = $derived(savedGameIn('practice'));
  const inProgress = $derived(
    savedDaily?.source.kind === 'daily' && savedDaily.source.date === today,
  );
  const weeklyRecord = $derived(
    records.find(
      (r) => r.result === 'won' && r.source.kind === 'weekly' && r.source.week === weekly.week,
    ),
  );
  const savedWeekly = $derived(savedGameIn('weekly'));
  const weeklyInProgress = $derived(
    savedWeekly?.source.kind === 'weekly' && savedWeekly.source.week === weekly.week,
  );

  const locale = $derived(getLocale());
  const longDate = $derived(
    new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }),
  );
  const monthTitle = $derived(
    new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(month),
  );
  const firstDay = $derived(
    (
      new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number } }
    ).getWeekInfo?.().firstDay ?? 1,
  );
  const weekdays = $derived(
    Array.from({ length: 7 }, (_, i) => {
      // 2024-01-01 was a Monday (ISO day 1).
      const day = ((firstDay - 1 + i) % 7) + 1;
      return new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(new Date(2024, 0, day));
    }),
  );
  const cells = $derived.by(() => {
    const year = month.getFullYear();
    const m = month.getMonth();
    const isoFirst = ((month.getDay() + 6) % 7) + 1; // 1 = Monday … 7 = Sunday
    const offset = (isoFirst - firstDay + 7) % 7;
    const days = new Date(year, m + 1, 0).getDate();
    return [
      ...Array.from({ length: offset }, () => null),
      ...Array.from({ length: days }, (_, i) => {
        const date = new Date(year, m, i + 1);
        const key = localDateKey(date);
        return {
          day: i + 1,
          key,
          date,
          done: completed.has(key),
          today: key === today,
          past: key < today,
        };
      }),
    ];
  });
  const isCurrentMonth = $derived(
    month.getFullYear() === new Date().getFullYear() && month.getMonth() === new Date().getMonth(),
  );

  function shiftMonth(delta: number): void {
    month = new Date(month.getFullYear(), month.getMonth() + delta, 1);
  }

  function practise(date: Date): void {
    const source = savedPractice?.source;
    if (source?.kind === 'dailyPractice' && source.date === localDateKey(date))
      resumeSaved('practice', { replace: true });
    else practiceDate = date;
  }

  function startPractice(): void {
    if (!practiceDate) return;
    void startDailyGame(localDateKey(practiceDate), true);
    practiceDate = null;
  }

  function play(): void {
    if (inProgress) resumeSaved('daily', { replace: true });
    // An unfinished challenge of an earlier day would be replaced.
    else if (savedDaily) confirmReplace = 'daily';
    else void startDailyGame(today);
  }

  function playWeekly(): void {
    if (weeklyInProgress) resumeSaved('weekly', { replace: true });
    // An unfinished challenge of an earlier week would be replaced.
    else if (savedWeekly) confirmReplace = 'weekly';
    else void startWeeklyGame(today);
  }
</script>

<main class="screen">
  <ScreenHeader title={t('daily.title')} onback={() => goBack()} />

  <Card elevated>
    <p class="date">{capitalizeFirst(longDate.format(new Date()), locale)}</p>
    <!-- Status depends on stored records: render it once they are loaded. -->
    {#if loaded}
      <p class="meta">
        {t(`difficulty.${challenge.difficulty}`)} ·
        {#if todayRecord}
          <span class="done">
            <Check size={16} aria-hidden="true" />
            {t('daily.completed', { time: formatDuration(todayRecord.elapsedMs) })}
          </span>
        {:else if inProgress}
          {t('daily.inProgress')}
        {:else}
          {t('daily.notStarted')}
        {/if}
      </p>
      {#if todayRecord}
        <Button variant="secondary" disabled>{t('daily.done')}</Button>
      {:else}
        <Button variant="primary" disabled={session.loading} onclick={play}>
          {#snippet icon()}<Play size={20} />{/snippet}
          {inProgress ? t('daily.continue') : t('daily.play')}
        </Button>
      {/if}
      {#if session.loading}
        <p class="meta" role="status">{t('difficulty.preparing')}</p>
      {/if}
    {/if}
  </Card>

  <Card>
    <h2 class="weekly-title">{t('weekly.title', { number: weekly.number })}</h2>
    {#if loaded}
      <p class="meta">
        {t(`variant.${weekly.variant}`)} · {t(`difficulty.${weekly.difficulty}`)} ·
        {#if weeklyRecord}
          <span class="done">
            <Check size={16} aria-hidden="true" />
            {t('daily.completed', { time: formatDuration(weeklyRecord.elapsedMs) })}
          </span>
        {:else if weeklyInProgress}
          {t('daily.inProgress')}
        {:else}
          {t('daily.notStarted')}
        {/if}
      </p>
      <p class="meta hint">{t('weekly.description')}</p>
      {#if weeklyRecord}
        <Button variant="secondary" disabled>{t('weekly.done')}</Button>
      {:else}
        <Button variant="secondary" disabled={session.loading} onclick={playWeekly}>
          {#snippet icon()}<CalendarRange size={20} />{/snippet}
          {weeklyInProgress ? t('daily.continue') : t('weekly.play')}
        </Button>
      {/if}
    {/if}
  </Card>

  <div class="streaks">
    <Card>
      <span class="streak-value">
        <Flame size={20} aria-hidden="true" />{tCount('daily.days', streak.current)}
      </span>
      <span class="label">{t('daily.streak')}</span>
    </Card>
    <Card>
      <span class="streak-value">{tCount('daily.days', streak.best)}</span>
      <span class="label">{t('daily.bestStreak')}</span>
    </Card>
  </div>

  <section aria-labelledby="history-title">
    <div class="month">
      <h2 id="history-title">
        {t('daily.history')} · <span>{capitalizeFirst(monthTitle, locale)}</span>
      </h2>
      <div class="month-nav">
        <button type="button" aria-label={t('daily.previousMonth')} onclick={() => shiftMonth(-1)}>
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          aria-label={t('daily.nextMonth')}
          disabled={isCurrentMonth}
          onclick={() => shiftMonth(1)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
    <div class="calendar">
      {#each weekdays as weekday, i (i)}
        <span class="weekday" aria-hidden="true">{weekday}</span>
      {/each}
      {#each cells as cell, i (cell?.key ?? `pad-${i}`)}
        {#if cell}
          {#snippet content()}
            <span aria-hidden="true">{cell.day}</span>
            <span class="visually-hidden">
              {cell.done
                ? t('daily.dayCompleted', { date: longDate.format(cell.date) })
                : longDate.format(cell.date)}
            </span>
          {/snippet}
          {#if cell.past}
            <button
              type="button"
              class="day"
              class:done={cell.done}
              disabled={session.loading}
              onclick={() => practise(cell.date)}
            >
              {@render content()}
            </button>
          {:else}
            <span class="day" class:done={cell.done} class:today={cell.today}>
              {@render content()}
            </span>
          {/if}
        {:else}
          <span></span>
        {/if}
      {/each}
    </div>
    <p class="meta hint">{t('daily.practiceHint')}</p>
  </section>
</main>

<Dialog
  open={confirmReplace !== null}
  title={t('confirm.newGame.title')}
  description={t(confirmReplace === 'weekly' ? 'confirm.replace.weekly' : 'confirm.replace.daily')}
  oncancel={() => (confirmReplace = null)}
>
  <Button
    variant="primary"
    onclick={() => {
      void (confirmReplace === 'weekly' ? startWeeklyGame(today) : startDailyGame(today));
      confirmReplace = null;
    }}
  >
    {t('confirm.newGame.action')}
  </Button>
  <Button variant="secondary" onclick={() => (confirmReplace = null)}>{t('common.cancel')}</Button>
</Dialog>

<Dialog
  open={practiceDate !== null}
  title={t('daily.practice.title', { date: practiceDate ? longDate.format(practiceDate) : '' })}
  description={[t('daily.practice.body'), savedPractice ? t('confirm.replace.practice') : '']
    .filter(Boolean)
    .join(' ')}
  oncancel={() => (practiceDate = null)}
>
  <Button variant="primary" onclick={startPractice}>
    {#snippet icon()}<Play size={20} />{/snippet}
    {t('daily.practice.action')}
  </Button>
  <Button variant="secondary" onclick={() => (practiceDate = null)}>{t('common.cancel')}</Button>
</Dialog>

<style>
  .screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    width: min(100%, 32rem);
    margin: 0 auto;
    padding: var(--space-4) var(--space-4) var(--space-8);
  }

  p {
    margin: 0;
  }

  .date {
    font-family: var(--font-heading);
    font-size: var(--text-section);
    font-weight: 600;
  }

  .meta {
    color: var(--color-text-secondary);
  }

  .weekly-title {
    font-family: var(--font-heading);
    font-size: var(--text-section);
    font-weight: 600;
    color: var(--color-text-primary);
  }

  .done {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--color-success);
    font-weight: 600;
  }

  .streaks {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }

  .streak-value {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-family: var(--font-heading);
    font-size: var(--text-section);
    font-weight: 600;
    color: var(--color-primary);
  }

  .label {
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
  }

  .month {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-3);
  }

  h2 {
    font-family: var(--font-body);
    font-size: var(--text-body);
    font-weight: 600;
    color: var(--color-text-secondary);
  }

  .month-nav {
    display: flex;
    gap: var(--space-1);
  }

  .month-nav button {
    display: grid;
    place-items: center;
    width: var(--target-min);
    height: var(--target-min);
    border: none;
    border-radius: var(--radius-button);
    background: transparent;
    color: var(--color-text-primary);
    cursor: pointer;
  }

  .month-nav button:disabled {
    opacity: 0.3;
    cursor: default;
  }

  .calendar {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: var(--space-1);
    text-align: center;
  }

  .weekday {
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
    text-transform: uppercase;
  }

  .day {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: 50%;
    font-variant-numeric: tabular-nums;
  }

  button.day {
    border: none;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  button.day:not(.done):hover {
    background: var(--color-surface-secondary);
  }

  .hint {
    margin-top: var(--space-3);
    font-size: var(--text-secondary);
  }

  .day.done {
    background: var(--color-primary);
    color: var(--color-on-primary);
    font-weight: 600;
  }

  .day.today:not(.done) {
    box-shadow: inset 0 0 0 2px var(--color-primary);
  }
</style>
