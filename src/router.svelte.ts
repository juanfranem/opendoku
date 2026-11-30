export type Screen =
  'home' | 'difficulty' | 'game' | 'results' | 'settings' | 'statistics' | 'daily' | 'learn';

/**
 * Minimal in-memory router on top of the History API, so the browser/system back
 * button behaves like the in-app back button. The URL never changes, which keeps
 * hosting trivial and reloads always land on Home (where "Continue" is offered).
 */
export const router = $state<{ screen: Screen }>({ screen: 'home' });

if (typeof window !== 'undefined') {
  history.replaceState({ screen: 'home' }, '');
  window.addEventListener('popstate', (event: PopStateEvent) => {
    router.screen = (event.state as { screen?: Screen } | null)?.screen ?? 'home';
  });
}

export function navigate(screen: Screen, { replace = false } = {}): void {
  if (screen === router.screen) return;
  if (replace) history.replaceState({ screen }, '');
  else history.pushState({ screen }, '');
  router.screen = screen;
}

/** Goes back when there is in-app history, otherwise to `fallback`. */
export function goBack(fallback: Screen = 'home'): void {
  if (router.screen !== 'home' && history.state?.screen === router.screen && history.length > 1) {
    history.back();
  } else {
    navigate(fallback, { replace: true });
  }
}
