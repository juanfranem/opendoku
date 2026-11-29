<script lang="ts">
  import { ArrowLeft } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { t } from '../../i18n/index.svelte';
  import IconButton from './IconButton.svelte';

  interface Props {
    title: string;
    subtitle?: string;
    onback: () => void;
    actions?: Snippet;
  }

  let { title, subtitle, onback, actions }: Props = $props();
</script>

<header>
  <IconButton label={t('common.back')} onclick={onback}><ArrowLeft /></IconButton>
  <div class="titles">
    <h1>{title}</h1>
    {#if subtitle}<p>{subtitle}</p>{/if}
  </div>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-min);
  }

  .titles {
    flex: 1;
    min-width: 0;
  }

  h1 {
    font-size: var(--text-section);
    font-weight: 600;
    line-height: 1.2;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  p {
    margin: 0;
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
  }

  .actions {
    display: flex;
    gap: var(--space-1);
  }
</style>
