<script lang="ts">
  /**
   * Single-series bar chart. Bars are drawn with plain HTML; screen readers get
   * a visually hidden table with the same data instead.
   */
  interface Bar {
    key: string;
    value: number;
    /** Bar name, e.g. a date. */
    label: string;
    /** Formatted value. */
    valueLabel: string;
  }

  interface Props {
    title: string;
    bars: Bar[];
    /** Table column headers. */
    labelHeader: string;
    valueHeader: string;
    /** Formats the scale's top value. */
    format: (value: number) => string;
  }

  let { title, bars, labelHeader, valueHeader, format }: Props = $props();
  let active: number | null = $state(null);

  const max = $derived(Math.max(1, ...bars.map((b) => b.value)));
  const tip = $derived(active === null ? undefined : bars[active]);
</script>

<figure class="chart">
  <figcaption>{title}</figcaption>
  <div class="plot" aria-hidden="true">
    <span class="scale">{format(max)}</span>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="bars" onpointerleave={() => (active = null)}>
      {#each bars as bar, i (bar.key)}
        <div class="slot" class:active={active === i} onpointerenter={() => (active = i)}>
          <div class="bar" style:height="{(bar.value / max) * 100}%"></div>
        </div>
      {/each}
      {#if tip && active !== null}
        <div
          class="tip"
          style:left="{((active + 0.5) / bars.length) * 100}%"
          class:start={active < bars.length / 4}
          class:end={active >= (bars.length * 3) / 4}
        >
          <span>{tip.label}</span>
          <strong>{tip.valueLabel}</strong>
        </div>
      {/if}
    </div>
    <div class="axis">
      <span>{bars[0]?.label}</span>
      <span>{bars.at(-1)?.label}</span>
    </div>
  </div>
  <table class="visually-hidden">
    <caption>{title}</caption>
    <thead>
      <tr><th scope="col">{labelHeader}</th><th scope="col">{valueHeader}</th></tr>
    </thead>
    <tbody>
      {#each bars as bar (bar.key)}
        <tr><th scope="row">{bar.label}</th><td>{bar.valueLabel}</td></tr>
      {/each}
    </tbody>
  </table>
</figure>

<style>
  .chart {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin: 0;
  }

  figcaption {
    font-family: var(--font-heading);
    font-weight: 600;
  }

  .plot {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
    font-variant-numeric: tabular-nums;
  }

  /* Top of the scale, above a recessive gridline. */
  .scale {
    line-height: 1;
  }

  .bars {
    position: relative;
    display: flex;
    align-items: flex-end;
    height: 8rem;
    border-top: 1px dashed var(--color-border);
    border-bottom: 1px solid var(--color-border);
  }

  /* Full-height hit target, wider than the bar. */
  .slot {
    display: flex;
    flex: 1;
    align-items: flex-end;
    justify-content: center;
    height: 100%;
    padding: 0 1px;
  }

  .bar {
    width: min(100%, 1.5rem);
    border-radius: var(--radius-bar) var(--radius-bar) 0 0;
    background: var(--color-primary);
    transition: background-color var(--duration-micro) var(--ease-out);
  }

  .slot.active .bar {
    background: var(--color-primary-dark);
  }

  .tip {
    position: absolute;
    bottom: calc(100% + var(--space-1));
    display: flex;
    flex-direction: column;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-small);
    background: var(--color-text-primary);
    color: var(--color-background);
    white-space: nowrap;
    transform: translateX(-50%);
    pointer-events: none;
  }

  .tip.start {
    transform: translateX(-1rem);
  }

  .tip.end {
    transform: translateX(calc(-100% + 1rem));
  }

  .axis {
    display: flex;
    justify-content: space-between;
  }
</style>
