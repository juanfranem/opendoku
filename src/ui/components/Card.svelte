<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    elevated?: boolean;
    children: Snippet;
  }

  let { elevated = false, children }: Props = $props();
</script>

<div class="card" class:elevated>
  {@render children()}
</div>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--color-surface);
  }

  .elevated {
    box-shadow: var(--shadow-sm);
  }
</style>
