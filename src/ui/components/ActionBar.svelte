<script lang="ts">
  import { Eraser, Lightbulb, Palette, Pencil, Redo2, Undo2 } from '@lucide/svelte';
  import type { Component } from 'svelte';
  import { t } from '../../i18n/index.svelte';

  interface Props {
    canUndo: boolean;
    canRedo: boolean;
    /** Notes mode: off, on (grid notes), or centre or corner notes (D-026). */
    notesMode: 'off' | 'on' | 'centre' | 'corner';
    /** Remaining hints; null = unlimited. */
    hintsLeft: number | null;
    onundo: () => void;
    onredo: () => void;
    onnotes: () => void;
    onhint: () => void;
    onerase: () => void;
    /** Cycles the selected cell's colour mark; the action is shown only when given. */
    oncolor?: (() => void) | null;
  }

  let {
    canUndo,
    canRedo,
    notesMode,
    hintsLeft,
    onundo,
    onredo,
    onnotes,
    onhint,
    onerase,
    oncolor = null,
  }: Props = $props();

  interface Action {
    label: string;
    icon: Component;
    onclick: () => void;
    disabled?: boolean;
    pressed?: boolean;
    badge?: number | null;
    title?: string;
  }

  const actions: Action[] = $derived([
    { label: t('game.undo'), icon: Undo2, onclick: onundo, disabled: !canUndo },
    { label: t('game.redo'), icon: Redo2, onclick: onredo, disabled: !canRedo },
    {
      label:
        notesMode === 'corner'
          ? t('game.notes.corner')
          : notesMode === 'centre'
            ? t('game.notes.centre')
            : t('game.notes'),
      icon: Pencil,
      onclick: onnotes,
      pressed: notesMode !== 'off',
      title:
        notesMode === 'off'
          ? t('game.notesOff')
          : notesMode === 'on'
            ? t('game.notesOn')
            : t(notesMode === 'corner' ? 'game.notesCornerOn' : 'game.notesCentreOn'),
    },
    {
      label: t('game.hint'),
      icon: Lightbulb,
      onclick: onhint,
      disabled: hintsLeft === 0,
      badge: hintsLeft,
      title: hintsLeft === null ? undefined : t('game.hintsLeft', { count: hintsLeft }),
    },
    { label: t('game.erase'), icon: Eraser, onclick: onerase },
    ...(oncolor ? [{ label: t('game.color'), icon: Palette, onclick: oncolor }] : []),
  ]);
</script>

<div class="actions" style:--action-count={actions.length}>
  {#each actions as action (action.label)}
    <button
      type="button"
      class="action"
      class:pressed={action.pressed}
      disabled={action.disabled}
      aria-pressed={action.pressed}
      title={action.title}
      onclick={action.onclick}
    >
      <span class="icon" aria-hidden="true">
        <action.icon size={22} />
        {#if action.badge !== undefined && action.badge !== null}
          <span class="badge">{action.badge}</span>
        {/if}
      </span>
      <span class="label">{action.label}</span>
    </button>
  {/each}
</div>

<style>
  .actions {
    display: grid;
    /* minmax(0, …): a long label (e.g. German) must not widen its column. */
    grid-template-columns: repeat(var(--action-count), minmax(0, 1fr));
    gap: var(--space-1);
  }

  .action {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    min-height: var(--target-min);
    padding: var(--space-2) 0;
    border: none;
    border-radius: var(--radius-small);
    background: transparent;
    color: var(--color-text-primary);
    font-size: var(--text-secondary);
    cursor: pointer;
    transition: background-color var(--duration-micro) var(--ease-out);
  }

  .action:hover:not(:disabled) {
    background: var(--color-surface-secondary);
  }

  .action:disabled {
    cursor: default;
    opacity: 0.4;
  }

  .icon {
    position: relative;
    display: grid;
    place-items: center;
    /* Shrinks with the column in narrow landscape layouts with six actions. */
    width: min(2.75rem, 100%);
    aspect-ratio: 1;
    border-radius: var(--radius-small);
    background: var(--color-surface-secondary);
    transition: background-color var(--duration-transition) var(--ease-in-out);
  }

  .pressed .icon {
    background: var(--color-primary);
    color: var(--color-on-primary);
  }

  .badge {
    position: absolute;
    top: -6px;
    right: -6px;
    display: grid;
    place-items: center;
    min-width: 1.25rem;
    height: 1.25rem;
    padding: 0 4px;
    border-radius: var(--radius-pill);
    background: var(--color-primary);
    color: var(--color-on-primary);
    font-size: 0.6875rem;
    font-weight: 600;
  }

  /* Words too long for the column break with a hyphen, following <html lang>. */
  .label {
    max-width: 100%;
    line-height: 1.2;
    text-align: center;
    hyphens: auto;
    overflow-wrap: anywhere;
  }
</style>
