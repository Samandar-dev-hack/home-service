export type Place = { protocol: string; host: string; hostname: string };

type PanelEnv = { VITE_PANEL_URL?: string };

const PREFIX = 'panel.';

export function isPanelHost(place: Place = window.location): boolean {
  return place.hostname.toLowerCase().startsWith(PREFIX);
}

function withoutPrefix(host: string): string {
  return host.toLowerCase().startsWith(PREFIX) ? host.slice(PREFIX.length) : host;
}

function configured(env: PanelEnv): string | null {
  const value = (env.VITE_PANEL_URL ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^/\s]+$/i.test(value) ? value : null;
}

export function panelUrl(
  path: string,
  place: Place = window.location,
  env: PanelEnv = import.meta.env,
): string {
  const base = configured(env) ?? `${place.protocol}//${PREFIX}${withoutPrefix(place.host)}`;
  return `${base}${path}`;
}

export function appUrl(path: string, place: Place = window.location): string {
  return `${place.protocol}//${withoutPrefix(place.host)}${path}`;
}
