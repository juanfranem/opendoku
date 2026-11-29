<script lang="ts">
  interface Props {
    label: string;
    description?: string;
    checked: boolean;
    onchange: (checked: boolean) => void;
  }

  let { label, description, checked, onchange }: Props = $props();
  const id = `switch-${Math.random().toString(36).slice(2)}`;
</script>

<div class="row">
  <div class="text">
    <label id="{id}-label" for={id}>{label}</label>
    {#if description}<p id="{id}-description">{description}</p>{/if}
  </div>
  <button
    {id}
    type="button"
    role="switch"
    class="switch"
    aria-checked={checked}
    aria-labelledby="{id}-label"
    aria-describedby={description ? `${id}-description` : undefined}
    onclick={() => onchange(!checked)}
  >
    <span class="thumb" aria-hidden="true"></span>
  </button>
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  .text {
    flex: 1;
    min-width: 0;
  }

  label {
    font-weight: 500;
    font-size: var(--text-subtitle);
  }

  p {
    margin: 0;
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
  }

  .switch {
    position: relative;
    flex-shrink: 0;
    width: 3.25rem;
    height: 2rem;
    padding: 0;
    border: none;
    border-radius: var(--radius-pill);
    background: var(--color-border);
    cursor: pointer;
    transition: background-color var(--duration-transition) var(--ease-in-out);
  }

  /* Larger invisible hit area for touch. */
  .switch::before {
    content: '';
    position: absolute;
    inset: -0.5rem;
  }

  .switch[aria-checked='true'] {
    background: var(--color-primary);
  }

  .thumb {
    position: absolute;
    top: 0.25rem;
    left: 0.25rem;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.25);
    transition: transform var(--duration-transition) var(--ease-in-out);
  }

  .switch[aria-checked='true'] .thumb {
    transform: translateX(1.25rem);
  }
</style>
