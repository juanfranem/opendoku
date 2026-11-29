<script lang="ts">
  import { Download, Smartphone, Trash2, Upload } from '@lucide/svelte';
  import { t } from '../../i18n/index.svelte';
  import { goBack } from '../../router.svelte';
  import type { BackupData } from '../../storage/backup';
  import {
    deleteEverything,
    downloadBackup,
    importBackup,
    readBackupFile,
  } from '../../stores/data';
  import { install, needsManualIosInstall, pwa } from '../../stores/pwa.svelte';
  import { settings, updateSettings } from '../../stores/settings.svelte';
  import { showToast } from '../../stores/toast.svelte';
  import Button from '../components/Button.svelte';
  import Card from '../components/Card.svelte';
  import ChoiceGroup from '../components/ChoiceGroup.svelte';
  import Dialog from '../components/Dialog.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';

  const SOURCE_URL = 'https://github.com/juanfranem/opendoku';

  let fileInput: HTMLInputElement | undefined = $state();
  // Raw (not deeply reactive): this object goes straight into IndexedDB, which cannot store proxies.
  let pendingImport: BackupData | null = $state.raw(null);
  let confirmDelete = $state(false);

  async function onFileChosen(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // allow choosing the same file again
    if (!file) return;
    const result = await readBackupFile(file);
    if (result.ok) pendingImport = result.data;
    else showToast(t(`backup.error.${result.error}`), 6000);
  }

  async function confirmImport(): Promise<void> {
    const data = pendingImport;
    pendingImport = null;
    if (!data) return;
    await importBackup(data);
    showToast(t('backup.imported'));
  }

  async function confirmDeleteAll(): Promise<void> {
    confirmDelete = false;
    await deleteEverything();
    showToast(t('backup.deleted'));
  }
</script>

<main class="screen">
  <ScreenHeader title={t('settings.title')} onback={() => goBack()} />

  <section>
    <h2>{t('settings.appearance')}</h2>
    <Card>
      <ChoiceGroup
        legend={t('settings.theme')}
        value={settings.theme}
        options={[
          { value: 'system', label: t('settings.theme.system') },
          { value: 'light', label: t('settings.theme.light') },
          { value: 'dark', label: t('settings.theme.dark') },
        ]}
        onchange={(theme) => void updateSettings({ theme })}
      />
      <ChoiceGroup
        legend={t('settings.language')}
        value={settings.locale}
        options={[
          { value: 'system', label: t('settings.language.system') },
          { value: 'en', label: 'English' },
          { value: 'es', label: 'Español' },
        ]}
        onchange={(locale) => void updateSettings({ locale })}
      />
    </Card>
  </section>

  <section>
    <h2>{t('settings.game')}</h2>
    <Card>
      <ChoiceGroup
        legend={t('settings.mistakeLimit')}
        description={t('settings.mistakeLimit.description')}
        value={settings.mistakeLimit}
        options={[
          { value: null, label: t('settings.mistakeLimit.unlimited') },
          { value: 5, label: '5' },
          { value: 3, label: '3' },
          { value: 1, label: t('settings.mistakeLimit.none') },
        ]}
        onchange={(mistakeLimit) => void updateSettings({ mistakeLimit })}
      />
    </Card>
  </section>

  <section>
    <h2>{t('settings.data')}</h2>
    <Card>
      <p class="secondary">{t('settings.data.description')}</p>
      <Button variant="secondary" onclick={() => void downloadBackup()}>
        {#snippet icon()}<Download size={20} />{/snippet}
        {t('settings.export')}
      </Button>
      <Button variant="secondary" onclick={() => fileInput?.click()}>
        {#snippet icon()}<Upload size={20} />{/snippet}
        {t('settings.import')}
      </Button>
      <input
        bind:this={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onchange={(event) => void onFileChosen(event)}
      />
      <Button variant="text" onclick={() => (confirmDelete = true)}>
        {#snippet icon()}<Trash2 size={18} />{/snippet}
        {t('settings.deleteAll')}
      </Button>
    </Card>
  </section>

  <section>
    <h2>{t('settings.about')}</h2>
    <Card>
      {#if pwa.canInstall}
        <p class="secondary">{t('settings.install.description')}</p>
        <Button variant="primary" onclick={() => void install()}>
          {#snippet icon()}<Smartphone size={20} />{/snippet}
          {t('settings.install')}
        </Button>
      {:else if needsManualIosInstall()}
        <p class="secondary">{t('settings.install.ios')}</p>
      {/if}
      {#if !window.isSecureContext}
        <p class="warning" role="note">{t('settings.insecure')}</p>
      {/if}
      <p>{t('app.name')} · {t('settings.version', { version: __APP_VERSION__ })}</p>
      <p class="secondary">{t('settings.license')}</p>
      <p>
        <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{t('settings.source')}</a>
      </p>
    </Card>
  </section>
</main>

<Dialog
  open={pendingImport !== null}
  title={t('confirm.import.title')}
  description={t('confirm.import.body')}
  oncancel={() => (pendingImport = null)}
>
  <Button variant="primary" onclick={() => void confirmImport()}>
    {t('confirm.import.action')}
  </Button>
  <Button variant="secondary" onclick={() => (pendingImport = null)}>{t('common.cancel')}</Button>
</Dialog>

<Dialog
  open={confirmDelete}
  title={t('confirm.deleteAll.title')}
  description={t('confirm.deleteAll.body')}
  oncancel={() => (confirmDelete = false)}
>
  <Button variant="primary" onclick={() => void confirmDeleteAll()}>
    {t('confirm.deleteAll.action')}
  </Button>
  <Button variant="secondary" onclick={() => (confirmDelete = false)}>{t('common.cancel')}</Button>
</Dialog>

<style>
  .screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    width: min(100%, 36rem);
    margin: 0 auto;
    padding: var(--space-4) var(--space-4) var(--space-8);
  }

  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  h2 {
    padding: 0 var(--space-2);
    color: var(--color-text-secondary);
    font-family: var(--font-body);
    font-size: var(--text-body);
    font-weight: 600;
  }

  p {
    margin: 0;
  }

  .secondary {
    color: var(--color-text-secondary);
  }

  .warning {
    padding: var(--space-3);
    border-radius: var(--radius-small);
    background: var(--color-surface-secondary);
    border-left: 4px solid var(--color-warning);
  }

  a {
    color: var(--color-primary);
    font-weight: 500;
  }
</style>
