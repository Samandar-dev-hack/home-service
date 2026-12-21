import { describe, expect, it } from 'vitest';
import { appUrl, isPanelHost, panelUrl } from './host';

const app = { protocol: 'https:', host: 'homeservice.example.uz', hostname: 'homeservice.example.uz' };
const panel = {
  protocol: 'https:',
  host: 'panel.homeservice.example.uz',
  hostname: 'panel.homeservice.example.uz',
};
const localApp = { protocol: 'http:', host: 'localhost:5190', hostname: 'localhost' };
const localPanel = { protocol: 'http:', host: 'panel.localhost:5190', hostname: 'panel.localhost' };

describe('panel host', () => {
  it('is the panel only when the host name starts with panel.', () => {
    expect(isPanelHost(panel)).toBe(true);
    expect(isPanelHost(localPanel)).toBe(true);
    expect(isPanelHost(app)).toBe(false);
    expect(isPanelHost(localApp)).toBe(false);
    expect(isPanelHost({ ...app, hostname: 'mypanel.example.uz' })).toBe(false);
    expect(isPanelHost({ ...app, hostname: 'PANEL.example.uz' })).toBe(true);
  });

  it('reads the current page when no place is given', () => {
    expect(isPanelHost()).toBe(false);
  });

  it('builds the panel address by putting panel. before the host and keeping the port', () => {
    expect(panelUrl('/admin/ustalar', app, {})).toBe('https://panel.homeservice.example.uz/admin/ustalar');
    expect(panelUrl('/kirish', localApp, {})).toBe('http://panel.localhost:5190/kirish');
    expect(panelUrl('/', panel, {})).toBe('https://panel.homeservice.example.uz/');
  });

  it('prefers the configured panel address and drops its trailing slash', () => {
    const env = { VITE_PANEL_URL: 'https://ustalar.example.uz/' };
    expect(panelUrl('/admin/ustalar', app, env)).toBe('https://ustalar.example.uz/admin/ustalar');
    expect(panelUrl('/', app, { VITE_PANEL_URL: '   ' })).toBe('https://panel.homeservice.example.uz/');
  });

  it('ignores a configured panel address that is not an http link', () => {
    expect(panelUrl('/', app, { VITE_PANEL_URL: 'javascript:alert(1)' })).toBe(
      'https://panel.homeservice.example.uz/',
    );
  });

  it('builds the app address by dropping panel. from the host', () => {
    expect(appUrl('/admin', panel)).toBe('https://homeservice.example.uz/admin');
    expect(appUrl('/', localPanel)).toBe('http://localhost:5190/');
    expect(appUrl('/mijoz', app)).toBe('https://homeservice.example.uz/mijoz');
  });
});
