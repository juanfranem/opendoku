<script lang="ts" module>
  import {
    Award,
    Brain,
    CalendarCheck,
    CalendarDays,
    CalendarHeart,
    Crown,
    Flame,
    Gem,
    GraduationCap,
    Layers,
    Medal,
    Puzzle,
    Sparkles,
    Trophy,
    Zap,
  } from '@lucide/svelte';
  import type { AchievementId } from '../../domain/achievements';

  const ICONS: Record<AchievementId, typeof Trophy> = {
    firstWin: Trophy,
    wins10: Medal,
    wins50: Award,
    wins100: Crown,
    winStreak5: Flame,
    flawless: Sparkles,
    pureLogic: Brain,
    quick: Zap,
    master: GraduationCap,
    legend: Gem,
    allLevels: Layers,
    daily1: CalendarCheck,
    daily7: CalendarDays,
    daily30: CalendarHeart,
    custom: Puzzle,
  };
</script>

<script lang="ts">
  import type { AchievementStatus } from '../../domain/achievements';
  import { t } from '../../i18n/index.svelte';

  interface Props {
    achievement: Pick<AchievementStatus, 'id'> & Partial<AchievementStatus>;
  }

  let { achievement }: Props = $props();
  const Icon = $derived(ICONS[achievement.id]);
  const locked = $derived(achievement.unlocked === false);
  const showProgress = $derived(locked && (achievement.target ?? 1) > 1);
</script>

<div class="achievement" class:locked>
  <span class="icon" aria-hidden="true"><Icon size={22} /></span>
  <span class="text">
    <span class="name">{t(`achievement.${achievement.id}`)}</span>
    <span class="description">{t(`achievement.${achievement.id}.description`)}</span>
    {#if locked}
      <span class="state">
        {showProgress
          ? t('achievements.progress', {
              progress: achievement.progress ?? 0,
              target: achievement.target ?? 1,
            })
          : t('achievements.locked')}
      </span>
    {/if}
  </span>
</div>

<style>
  .achievement {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .icon {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 50%;
    background: var(--color-primary-light);
    color: var(--color-primary-dark);
  }

  .locked .icon {
    background: var(--color-surface-secondary);
    color: var(--color-text-secondary);
  }

  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .name {
    font-weight: 600;
  }

  .description,
  .state {
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
  }

  .state {
    font-variant-numeric: tabular-nums;
  }
</style>
