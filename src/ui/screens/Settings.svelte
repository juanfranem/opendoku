<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import { goBack } from '../../router.svelte';
  import { settings, updateSettings } from '../../stores/settings.svelte';
  import Card from '../components/Card.svelte';
  import ChoiceGroup from '../components/ChoiceGroup.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';

  const SOURCE_URL = 'https://github.com/juanfranem/opendoku';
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
    <h2>{t('settings.about')}</h2>
    <Card>
      <p>{t('app.name')} · {t('settings.version', { version: __APP_VERSION__ })}</p>
      <p class="secondary">{t('settings.license')}</p>
      <p>
        <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{t('settings.source')}</a>
      </p>
    </Card>
  </section>
</main>

<style>
  .screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    width: min(100%, 36rem);
    margin: 0 auto;
    padding: var(--space-4);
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

  a {
    color: var(--color-primary);
    font-weight: 500;
  }
</style>
