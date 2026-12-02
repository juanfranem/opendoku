<script lang="ts">
  import {
    ChartNoAxesColumn,
    Download,
    RotateCcw,
    Smartphone,
    Trash2,
    Upload,
  } from '@lucide/svelte';
  import { canVibrate } from '../../feedback/feedback';
  import { t, type MessageKey } from '../../i18n/index.svelte';
  import { goBack } from '../../router.svelte';
  import type { BackupData } from '../../storage/backup';
  import {
    deleteEverything,
    downloadBackup,
    importBackup,
    readBackupFile,
    resetStatistics,
  } from '../../stores/data';
  import { install, needsManualIosInstall, pwa } from '../../stores/pwa.svelte';
  import { restoreDefaultSettings, settings, updateSettings } from '../../stores/settings.svelte';
  import { showToast } from '../../stores/toast.svelte';
  import { wakeLockSupported } from '../../stores/wake-lock';
  import Button from '../components/Button.svelte';
  import Card from '../components/Card.svelte';
  import ChoiceGroup from '../components/ChoiceGroup.svelte';
  import Dialog from '../components/Dialog.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';
  import Switch from '../components/Switch.svelte';

  const SOURCE_URL = 'https://github.com/juanfranem/opendoku';

  let fileInput: HTMLInputElement | undefined = $state();
  // Raw (not deeply reactive): this object goes straight into IndexedDB, which cannot store proxies.
  let pendingImport: BackupData | null = $state.raw(null);

  /** Destructive actions, each confirmed in a dialog before running. */
  const ACTIONS = {
    resetStats: { run: resetStatistics, done: 'data.statsReset' },
    restoreDefaults: { run: restoreDefaultSettings, done: 'data.defaultsRestored' },
    deleteAll: { run: deleteEverything, done: 'backup.deleted' },
  } satisfies Record<string, { run: () => Promise<void>; done: MessageKey }>;
  type Action = keyof typeof ACTIONS;
  let confirming: Action | null = $state(null);

  async function runConfirmed(): Promise<void> {
    const action = confirming;
    confirming = null;
    if (!action) return;
    await ACTIONS[action].run();
    showToast(t(ACTIONS[action].done));
  }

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
          { value: 'fr', label: 'Français' },
          { value: 'pt', label: 'Português' },
          { value: 'it', label: 'Italiano' },
          { value: 'de', label: 'Deutsch' },
        ]}
        onchange={(locale) => void updateSettings({ locale })}
      />
      <ChoiceGroup
        legend={t('settings.accent')}
        value={settings.accent}
        options={[
          { value: 'violet', label: t('settings.accent.violet') },
          { value: 'blue', label: t('settings.accent.blue') },
          { value: 'green', label: t('settings.accent.green') },
          { value: 'pink', label: t('settings.accent.pink') },
        ]}
        onchange={(accent) => void updateSettings({ accent })}
      />
      <ChoiceGroup
        legend={t('settings.boardSize')}
        description={t('settings.boardSize.description')}
        value={settings.boardSize}
        options={[
          { value: 'small', label: t('settings.boardSize.small') },
          { value: 'normal', label: t('settings.boardSize.normal') },
          { value: 'large', label: t('settings.boardSize.large') },
        ]}
        onchange={(boardSize) => void updateSettings({ boardSize })}
      />
      <ChoiceGroup
        legend={t('settings.boardStyle')}
        value={settings.boardStyle}
        options={[
          { value: 'classic', label: t('settings.boardStyle.classic') },
          { value: 'soft', label: t('settings.boardStyle.soft') },
        ]}
        onchange={(boardStyle) => void updateSettings({ boardStyle })}
      />
    </Card>
  </section>

  <section>
    <h2>{t('settings.game')}</h2>
    <Card>
      <ChoiceGroup
        legend={t('settings.validation')}
        description={t('settings.validation.description')}
        value={settings.validation}
        options={[
          { value: 'immediate', label: t('settings.validation.immediate') },
          { value: 'onCompletion', label: t('settings.validation.onCompletion') },
        ]}
        onchange={(validation) => void updateSettings({ validation })}
      />
      <ChoiceGroup
        legend={t('settings.inputMode')}
        description={t('settings.inputMode.description')}
        value={settings.inputMode}
        options={[
          { value: 'cell', label: t('settings.inputMode.cell') },
          { value: 'digit', label: t('settings.inputMode.digit') },
        ]}
        onchange={(inputMode) => void updateSettings({ inputMode })}
      />
      <ChoiceGroup
        legend={t('settings.noteStyle')}
        description={t('settings.noteStyle.description')}
        value={settings.noteStyle}
        options={[
          { value: 'grid', label: t('settings.noteStyle.grid') },
          { value: 'cornerCentre', label: t('settings.noteStyle.cornerCentre') },
        ]}
        onchange={(noteStyle) => void updateSettings({ noteStyle })}
      />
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
      <ChoiceGroup
        legend={t('settings.hintLimit')}
        description={t('settings.newGamesOnly')}
        value={settings.hintLimit}
        options={[
          { value: null, label: t('settings.hintLimit.unlimited') },
          { value: 5, label: '5' },
          { value: 3, label: '3' },
          { value: 1, label: '1' },
          { value: 0, label: t('settings.hintLimit.none') },
        ]}
        onchange={(hintLimit) => void updateSettings({ hintLimit })}
      />
      <ChoiceGroup
        legend={t('settings.hintStyle')}
        description={t('settings.hintStyle.description')}
        value={settings.hintStyle}
        options={[
          { value: 'direct', label: t('settings.hintStyle.direct') },
          { value: 'steps', label: t('settings.hintStyle.steps') },
        ]}
        onchange={(hintStyle) => void updateSettings({ hintStyle })}
      />
      <Switch
        label={t('settings.cellColors')}
        description={t('settings.cellColors.description')}
        checked={settings.cellColors}
        onchange={(cellColors) => void updateSettings({ cellColors })}
      />
      <Switch
        label={t('settings.showTimer')}
        description={t('settings.showTimer.description')}
        checked={settings.showTimer}
        onchange={(showTimer) => void updateSettings({ showTimer })}
      />
      {#if wakeLockSupported}
        <Switch
          label={t('settings.keepAwake')}
          description={t('settings.keepAwake.description')}
          checked={settings.keepAwake}
          onchange={(keepAwake) => void updateSettings({ keepAwake })}
        />
      {/if}
      <Switch
        label={t('settings.highlightPeers')}
        description={t('settings.highlightPeers.description')}
        checked={settings.highlightPeers}
        onchange={(highlightPeers) => void updateSettings({ highlightPeers })}
      />
      <Switch
        label={t('settings.highlightSame')}
        description={t('settings.highlightSame.description')}
        checked={settings.highlightSameNumber}
        onchange={(highlightSameNumber) => void updateSettings({ highlightSameNumber })}
      />
      <Switch
        label={t('settings.autoRemoveNotes')}
        description={t('settings.autoRemoveNotes.description')}
        checked={settings.autoRemoveNotes}
        onchange={(autoRemoveNotes) => void updateSettings({ autoRemoveNotes })}
      />
      <Switch
        label={t('settings.confirmErase')}
        checked={settings.confirmErase}
        onchange={(confirmErase) => void updateSettings({ confirmErase })}
      />
      <Switch
        label={t('settings.confirmHint')}
        checked={settings.confirmHint}
        onchange={(confirmHint) => void updateSettings({ confirmHint })}
      />
    </Card>
  </section>

  <section>
    <h2>{t('settings.soundVibration')}</h2>
    <Card>
      <Switch
        label={t('settings.sound')}
        checked={settings.sound}
        onchange={(sound) => void updateSettings({ sound })}
      />
      {#if settings.sound}
        <Switch
          label={t('settings.soundInput')}
          checked={settings.soundInput}
          onchange={(soundInput) => void updateSettings({ soundInput })}
        />
        <Switch
          label={t('settings.soundError')}
          checked={settings.soundError}
          onchange={(soundError) => void updateSettings({ soundError })}
        />
        <Switch
          label={t('settings.soundSuccess')}
          checked={settings.soundSuccess}
          onchange={(soundSuccess) => void updateSettings({ soundSuccess })}
        />
      {/if}
      <!-- Hidden where the browser cannot vibrate (e.g. iOS). -->
      {#if canVibrate()}
        <Switch
          label={t('settings.vibrateTap')}
          checked={settings.vibrateTap}
          onchange={(vibrateTap) => void updateSettings({ vibrateTap })}
        />
        <Switch
          label={t('settings.vibrateError')}
          checked={settings.vibrateError}
          onchange={(vibrateError) => void updateSettings({ vibrateError })}
        />
      {/if}
    </Card>
  </section>

  <section>
    <h2>{t('settings.accessibility')}</h2>
    <Card>
      <ChoiceGroup
        legend={t('settings.numberSize')}
        value={settings.numberSize}
        options={[
          { value: 'normal', label: t('settings.boardSize.normal') },
          { value: 'large', label: t('settings.boardSize.large') },
        ]}
        onchange={(numberSize) => void updateSettings({ numberSize })}
      />
      <Switch
        label={t('settings.highContrast')}
        checked={settings.highContrast}
        onchange={(highContrast) => void updateSettings({ highContrast })}
      />
      <Switch
        label={t('settings.reduceMotion')}
        description={t('settings.reduceMotion.description')}
        checked={settings.reduceMotion}
        onchange={(reduceMotion) => void updateSettings({ reduceMotion })}
      />
      <Switch
        label={t('settings.largerTargets')}
        checked={settings.largerTargets}
        onchange={(largerTargets) => void updateSettings({ largerTargets })}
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
      <Button variant="text" onclick={() => (confirming = 'resetStats')}>
        {#snippet icon()}<ChartNoAxesColumn size={18} />{/snippet}
        {t('settings.resetStats')}
      </Button>
      <Button variant="text" onclick={() => (confirming = 'restoreDefaults')}>
        {#snippet icon()}<RotateCcw size={18} />{/snippet}
        {t('settings.restoreDefaults')}
      </Button>
      <Button variant="text" onclick={() => (confirming = 'deleteAll')}>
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
  open={confirming !== null}
  title={confirming ? t(`confirm.${confirming}.title`) : ''}
  description={confirming ? t(`confirm.${confirming}.body`) : ''}
  oncancel={() => (confirming = null)}
>
  <Button variant="primary" onclick={() => void runConfirmed()}>
    {confirming ? t(`confirm.${confirming}.action`) : ''}
  </Button>
  <Button variant="secondary" onclick={() => (confirming = null)}>{t('common.cancel')}</Button>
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
