<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import { applyUpdate, dismissUpdateNotice, pwa } from '../../stores/pwa.svelte';
  import { toast } from '../../stores/toast.svelte';
</script>

<div class="notices">
  <!-- Toasts are informational and let taps pass through, so they never block the board. -->
  <div role="status" aria-live="polite">
    {#if toast.message}
      {#key toast.id}<div class="notice passive">{toast.message}</div>{/key}
    {/if}
  </div>

  {#if pwa.needRefresh}
    <div class="notice" role="alert">
      <span>{t('pwa.update')}</span>
      <button type="button" class="primary" onclick={() => void applyUpdate()}>
        {t('pwa.reload')}
      </button>
      <button type="button" onclick={dismissUpdateNotice}>{t('common.dismiss')}</button>
    </div>
  {/if}
</div>

<style>
  .notices {
    position: fixed;
    left: 50%;
    bottom: calc(var(--space-4) + env(safe-area-inset-bottom));
    z-index: 10;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: min(100% - 2 * var(--space-4), 26rem);
    transform: translateX(-50%);
    pointer-events: none;
  }

  .notice {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-small);
    background: var(--color-text-primary);
    color: var(--color-background);
    box-shadow: var(--shadow-md);
    pointer-events: auto;
    animation: rise var(--duration-transition) var(--ease-out);
  }

  .notice.passive {
    pointer-events: none;
  }

  span {
    flex: 1;
  }

  button {
    min-height: 2.5rem;
    padding: 0 var(--space-3);
    border: none;
    border-radius: var(--radius-key);
    background: transparent;
    color: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  button.primary {
    background: var(--color-primary);
    color: var(--color-on-primary);
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
  }
</style>
