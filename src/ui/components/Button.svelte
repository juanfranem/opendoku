<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends HTMLButtonAttributes {
    /** `danger`: a secondary button for actions that throw progress away. */
    variant?: 'primary' | 'secondary' | 'danger' | 'text';
    icon?: Snippet;
    children: Snippet;
  }

  let { variant = 'primary', icon, children, type = 'button', ...rest }: Props = $props();
</script>

<button class="button {variant}" {type} {...rest}>
  {#if icon}<span class="icon" aria-hidden="true">{@render icon()}</span>{/if}
  {@render children()}
</button>

<style>
  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
    min-height: var(--target-min);
    padding: 0 var(--space-6);
    border: none;
    border-radius: var(--radius-button);
    font-weight: 600;
    font-size: var(--text-subtitle);
    cursor: pointer;
    transition:
      transform var(--duration-micro) var(--ease-out),
      background-color var(--duration-micro) var(--ease-out);
  }

  .button:active:not(:disabled) {
    transform: scale(0.97);
  }

  .button:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }

  .primary {
    min-height: var(--button-height-primary);
    background: var(--color-primary);
    color: var(--color-on-primary);
    box-shadow: var(--shadow-sm);
  }

  .primary:hover:not(:disabled) {
    background: var(--color-primary-dark);
  }

  .secondary,
  .danger {
    min-height: var(--button-height-secondary);
    background: var(--color-surface-secondary);
    color: var(--color-primary);
  }

  .secondary:hover:not(:disabled) {
    background: var(--color-primary-light);
  }

  .danger {
    color: var(--color-error-text);
  }

  .text {
    width: auto;
    background: transparent;
    color: var(--color-primary);
    padding: 0 var(--space-3);
  }

  .icon {
    display: inline-flex;
  }
</style>
