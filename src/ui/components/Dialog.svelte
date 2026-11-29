<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    open: boolean;
    title: string;
    description?: string;
    /** Called when the user dismisses the dialog with Esc. */
    oncancel?: () => void;
    children: Snippet;
  }

  let { open, title, description, oncancel, children }: Props = $props();
  let dialog: HTMLDialogElement | undefined = $state();

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  });

  const titleId = `dialog-title-${Math.random().toString(36).slice(2)}`;
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={titleId}
  oncancel={(event) => {
    event.preventDefault();
    oncancel?.();
  }}
>
  <h2 id={titleId}>{title}</h2>
  {#if description}<p>{description}</p>{/if}
  <div class="actions">{@render children()}</div>
</dialog>

<style>
  dialog {
    width: min(100% - 2 * var(--space-4), 22rem);
    padding: var(--space-6);
    border: none;
    border-radius: var(--radius-dialog);
    background: var(--color-surface);
    color: var(--color-text-primary);
    box-shadow: var(--shadow-md);
  }

  dialog[open] {
    animation: dialog-in var(--duration-dialog) var(--ease-out);
  }

  dialog::backdrop {
    background: rgb(20 16 32 / 0.45);
    backdrop-filter: blur(2px);
  }

  h2 {
    font-size: var(--text-section);
    font-weight: 600;
    text-align: center;
  }

  p {
    margin: var(--space-2) 0 0;
    color: var(--color-text-secondary);
    text-align: center;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin-top: var(--space-6);
  }

  @keyframes dialog-in {
    from {
      opacity: 0;
      transform: scale(0.96);
    }
  }
</style>
