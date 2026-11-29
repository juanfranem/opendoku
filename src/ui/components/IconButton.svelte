<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends HTMLButtonAttributes {
    /** Accessible name; also shown as a tooltip. Required because the button has no visible text. */
    label: string;
    filled?: boolean;
    children: Snippet;
  }

  let { label, filled = false, children, type = 'button', ...rest }: Props = $props();
</script>

<button class="icon-button" class:filled aria-label={label} title={label} {type} {...rest}>
  <span aria-hidden="true">{@render children()}</span>
</button>

<style>
  .icon-button {
    display: inline-grid;
    place-items: center;
    width: var(--target-min);
    height: var(--target-min);
    padding: 0;
    border: none;
    border-radius: var(--radius-button);
    background: transparent;
    color: var(--color-text-primary);
    cursor: pointer;
    transition:
      transform var(--duration-micro) var(--ease-out),
      background-color var(--duration-micro) var(--ease-out);
  }

  .icon-button.filled {
    background: var(--color-surface-secondary);
  }

  .icon-button:hover:not(:disabled) {
    background: var(--color-surface-secondary);
  }

  .icon-button:active:not(:disabled) {
    transform: scale(0.94);
    background: var(--color-primary-light);
  }

  .icon-button:disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }

  span {
    display: inline-flex;
  }
</style>
