// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { resolveApiBase } from '../src/services/api';
import { FitBounds } from '../src/components/MapView';
import Modal from '../src/components/Modal';

const map = vi.hoisted(() => ({ fitBounds: vi.fn(), flyTo: vi.fn(), getZoom: () => 11 }));
vi.mock('react-leaflet', () => ({ useMap: () => map }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test('local development keeps its default and hosted URLs accept a trailing slash', () => {
  expect(resolveApiBase(undefined, 'localhost')).toBe('http://127.0.0.1:5000/api');
  expect(resolveApiBase('https://api.example.org/api/', 'portal.example.org')).toBe('https://api.example.org/api');
});

test('hosted pages reject missing, insecure, loopback and malformed settings', () => {
  for (const value of ['', 'http://api.example.org/api', 'https://localhost/api',
    'https://127.0.0.1/api', 'https://[::1]/api', 'https://api.example.org/', 'bad']) {
    expect(resolveApiBase(value, 'portal.example.org')).toBeNull();
  }
});

test('invalid setup blocks account requests before fetch', async () => {
  vi.resetModules();
  vi.stubEnv('VITE_API_URL', 'bad');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const api = await import('../src/services/api');
  await expect(api.apiRequest('/auth/login', { method: 'POST' })).rejects.toThrow('VITE_API_URL');
  await expect(api.getApiStatus()).rejects.toThrow('VITE_API_URL');
  expect(fetch).not.toHaveBeenCalled();
});

test('new readings preserve pan and zoom, while changed coordinates reframe the map', () => {
  const a = { id: 'a', lat: 53.4, lng: -2.3 };
  const b = { id: 'b', lat: 53.6, lng: -2.2 };
  const { rerender } = render(<FitBounds points={[a, b]} />);
  rerender(<FitBounds points={[b, { ...a, aqi: 29 }]} />);
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
  rerender(<FitBounds points={[b, { ...a, lat: 53.3 }]} />);
  expect(map.fitBounds).toHaveBeenCalledTimes(2);
  rerender(<FitBounds points={[a, b]} focus={a} />);
  rerender(<FitBounds points={[a, b]} focus={{ ...a, aqi: 31 }} />);
  expect(map.flyTo).toHaveBeenCalledTimes(1);
  rerender(<FitBounds points={[a, b]} focus={b} />);
  expect(map.flyTo).toHaveBeenCalledTimes(2);
});

test('dialog preserves focus during edits and uses the latest Escape handler', () => {
  const first = vi.fn();
  const next = vi.fn();
  const form = close => <Modal open title="Sensor" onClose={close}>
    <input aria-label="Name" /><input aria-label="Unit" />
  </Modal>;
  const { rerender } = render(form(first));
  const unit = screen.getByLabelText('Unit');
  unit.focus();
  rerender(form(next));
  expect(document.activeElement).toBe(unit);
  fireEvent.keyDown(unit, { key: 'Escape' });
  expect(first).not.toHaveBeenCalled();
  expect(next).toHaveBeenCalledOnce();
});

test('dialog wraps Tab both ways and returns focus to the opener', () => {
  const opener = document.createElement('button');
  document.body.append(opener);
  opener.focus();
  const { unmount } = render(<Modal open title="Station" onClose={vi.fn()}>
    <button>Save</button><button disabled>Disabled</button>
  </Modal>);
  const save = screen.getByText('Save');
  const close = screen.getByLabelText('Close dialog');
  expect(document.activeElement).toBe(save);
  fireEvent.keyDown(save, { key: 'Tab' });
  expect(document.activeElement).toBe(close);
  fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(save);
  unmount();
  expect(document.activeElement).toBe(opener);
  opener.remove();
});
