<script lang="ts" generics="T extends string | number | null">
  interface Option {
    value: T;
    label: string;
  }

  interface Props {
    legend: string;
    description?: string;
    options: Option[];
    value: T;
    onchange: (value: T) => void;
  }

  let { legend, description, options, value, onchange }: Props = $props();
  const name = `choice-${Math.random().toString(36).slice(2)}`;
</script>

<fieldset>
  <legend>{legend}</legend>
  {#if description}<p>{description}</p>{/if}
  <div class="chips">
    {#each options as option (option.value)}
      <label class="chip" class:selected={option.value === value}>
        <input
          type="radio"
          {name}
          checked={option.value === value}
          onchange={() => onchange(option.value)}
        />
        {option.label}
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: none;
    min-width: 0;
  }

  legend {
    padding: 0;
    font-weight: 500;
    font-size: var(--text-subtitle);
  }

  p {
    margin: 0;
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }

  .chip {
    display: inline-flex;
    align-items: center;
    min-height: 2.5rem;
    padding: 0 var(--space-4);
    border-radius: var(--radius-pill);
    background: var(--color-surface-secondary);
    color: var(--color-text-primary);
    cursor: pointer;
    transition: background-color var(--duration-micro) var(--ease-out);
  }

  .chip.selected {
    background: var(--color-primary);
    color: var(--color-on-primary);
    font-weight: 600;
  }

  .chip:has(input:focus-visible) {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }
</style>
