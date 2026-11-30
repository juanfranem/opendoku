<script lang="ts">
  import { Check } from '@lucide/svelte';
  import { DIGITS, type Digit } from '../../domain/board';
  import { t } from '../../i18n/index.svelte';

  interface Props {
    /** Placements per digit (see digitProgress); 9 means complete. */
    progress: Record<Digit, number>;
    /** Digit in the selected cell, if any. */
    current: number;
    disabled: boolean;
    /** "Number first" mode: keys pick a digit and act as toggle buttons. */
    picking?: boolean;
    ondigit: (digit: Digit) => void;
  }

  let { progress, current, disabled, picking = false, ondigit }: Props = $props();

  function label(digit: Digit, completed: boolean): string {
    if (completed) return t('game.pad.completed', { digit });
    return t(picking ? 'game.pad.pick' : 'game.pad.digit', { digit });
  }
</script>

<div class="pad">
  {#each DIGITS as digit (digit)}
    {@const completed = progress[digit] >= 9}
    <button
      type="button"
      class="key"
      class:current={digit === current}
      class:completed
      {disabled}
      aria-label={label(digit, completed)}
      aria-pressed={picking ? digit === current : undefined}
      onclick={() => ondigit(digit)}
    >
      <span aria-hidden="true">{digit}</span>
      {#if completed}
        <span class="corner check" aria-hidden="true"><Check size={12} /></span>
      {:else}
        <span class="corner remaining" aria-hidden="true">{9 - progress[digit]}</span>
      {/if}
    </button>
  {/each}
</div>

<style>
  .pad {
    display: grid;
    grid-template-columns: repeat(var(--pad-columns, 9), 1fr);
    gap: var(--space-2);
  }

  .key {
    position: relative;
    display: grid;
    place-items: center;
    min-height: var(--target-min);
    height: var(--pad-key-height, auto);
    padding: 0;
    border: none;
    border-radius: var(--radius-key);
    background: var(--color-surface-secondary);
    color: var(--color-primary);
    font-size: calc(max(var(--text-pad), var(--pad-key-height, 0px) * 0.4) * var(--number-scale));
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    transition:
      transform var(--duration-micro) var(--ease-out),
      background-color var(--duration-micro) var(--ease-out);
  }

  .key:active:not(:disabled) {
    transform: scale(0.94);
  }

  .key.current {
    background: var(--color-primary);
    color: var(--color-on-primary);
  }

  .key.completed {
    color: var(--color-text-secondary);
    opacity: 0.55;
  }

  .key:disabled {
    cursor: default;
    opacity: 0.45;
  }

  .corner {
    position: absolute;
    top: 3px;
    right: 3px;
    display: inline-flex;
  }

  .check {
    color: var(--color-success);
  }

  /* How many of this digit are still to place. */
  .remaining {
    top: 2px;
    right: 5px;
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
    font-weight: 500;
    line-height: 1;
  }

  .key.current .remaining {
    color: inherit;
  }
</style>
