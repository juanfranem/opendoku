import { setLocalePreference } from '../i18n/index.svelte';
import { DEFAULT_SETTINGS, type Settings, type ThemePreference } from '../storage/db';
import { loadSettings, saveSettings } from '../storage/repositories';

export const settings = $state<Settings>({ ...DEFAULT_SETTINGS });

const THEME_COLORS = { light: '#F8F6FC', dark: '#20202D' } as const;

function applyTheme(theme: ThemePreference): void {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  // Keep the browser/OS chrome in sync: forced themes override both media-specific tags.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const scheme = meta.media.includes('dark') ? 'dark' : 'light';
    meta.content = THEME_COLORS[theme === 'system' ? scheme : theme];
  }
}

function apply(): void {
  applyTheme(settings.theme);
  setLocalePreference(settings.locale);
  const root = document.documentElement;
  if (settings.accent === 'violet') delete root.dataset.accent;
  else root.dataset.accent = settings.accent;
  root.dataset.boardSize = settings.boardSize;
  root.dataset.boardStyle = settings.boardStyle;
  root.dataset.numberSize = settings.numberSize;
  toggleAttribute(root, 'contrast', settings.highContrast ? 'high' : null);
  toggleAttribute(root, 'reduceMotion', settings.reduceMotion ? '' : null);
  toggleAttribute(root, 'largerTargets', settings.largerTargets ? '' : null);
}

function toggleAttribute(root: HTMLElement, key: string, value: string | null): void {
  if (value === null) delete root.dataset[key];
  else root.dataset[key] = value;
}

export async function initSettings(): Promise<void> {
  Object.assign(settings, await loadSettings());
  apply();
}

export async function restoreDefaultSettings(): Promise<void> {
  await updateSettings({ ...DEFAULT_SETTINGS });
}

export async function updateSettings(changes: Partial<Settings>): Promise<void> {
  Object.assign(settings, changes);
  apply();
  await saveSettings($state.snapshot(settings));
}
