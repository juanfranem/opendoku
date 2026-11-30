/**
 * PWA lifecycle: service-worker updates, offline readiness and installation.
 */
import { registerSW } from 'virtual:pwa-register';
import { t } from '../i18n/index.svelte';
import { showToastIfIdle } from './toast.svelte';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const pwa = $state({
  needRefresh: false,
  canInstall: false,
  installed: false,
});

let updateSW: ((reload?: boolean) => Promise<void>) | undefined;
let installEvent: BeforeInstallPromptEvent | null = null;

export function initPwa(): void {
  pwa.installed = window.matchMedia('(display-mode: standalone)').matches;

  // Service workers only exist in secure contexts (HTTPS or localhost).
  if (window.isSecureContext && 'serviceWorker' in navigator) {
    updateSW = registerSW({
      onNeedRefresh: () => (pwa.needRefresh = true),
      // Informational only: a self-dismissing toast that never blocks the board.
      onOfflineReady: () => showToastIfIdle(t('pwa.offlineReady')),
    });
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installEvent = event as BeforeInstallPromptEvent;
    pwa.canInstall = true;
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    pwa.canInstall = false;
    pwa.installed = true;
  });
}

export async function applyUpdate(): Promise<void> {
  await updateSW?.(true);
}

export function dismissUpdateNotice(): void {
  pwa.needRefresh = false;
}

export async function install(): Promise<void> {
  if (!installEvent) return;
  await installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  pwa.canInstall = false;
}

/** iOS/iPadOS Safari has no install prompt: users must use Share → Add to Home Screen. */
export function needsManualIosInstall(): boolean {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch support tells them apart.
  const ios =
    /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  return !pwa.installed && ios && !/crios|fxios|edgios/i.test(ua);
}
