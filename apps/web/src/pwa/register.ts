export function registerServiceWorker(production: boolean, nav: Navigator = navigator): void {
  if (!production || !('serviceWorker' in nav)) {
    return;
  }
  window.addEventListener(
    'load',
    () => {
      nav.serviceWorker.register('/sw.js').catch(() => undefined);
    },
    { once: true },
  );
}
