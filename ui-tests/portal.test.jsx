// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import App from '../src/App';

// Keep routing, forms, providers and the HTTP client real. Never open a socket
// or send a request to the student's development server during UI tests.
vi.mock('../src/services/readingStream', () => ({ connectReadings: () => () => {} }));

// Allow for first-time loading of lazy routes on slower CI machines.
configure({ asyncUtilTimeout: 4000 });

const email = 'viewer@example.test';
const password = 'sample input for a form test';
const station = {
  id: 'VD-001', name: 'Example', status: 'active', groups: ['air'],
  sensors: [{ id: 's1', label: 'Air', group: 'air', enabled: true }],
};
const json = (data, status = 200) => Response.json(data, { status });
const summary = () => ({ simulated: true, asOf: Date.now(), from: 0, rows: [] });
let routes;
let calls;

beforeEach(() => {
  // Use the isolated DOM's storage even when Node provides its own globals.
  vi.stubGlobal('localStorage', jsdom.window.localStorage);
  vi.stubGlobal('sessionStorage', jsdom.window.sessionStorage);
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  routes = {
    '/auth/login': () => json({
      token: 'test-session', expiresAt: Date.now() + 900000,
      user: { id: 'viewer', name: 'Test Viewer', email, role: 'Public Viewer' },
    }),
    '/auth/logout': () => new Response(null, { status: 204 }),
    '/stations': () => json([station]),
    '/alerts': () => json([]),
    '/alert-rules': () => json({ rules: [], metrics: {} }),
    '/readings/summary': () => json(summary()),
  };
  calls = [];
  vi.stubGlobal('fetch', async (url, options) => {
    const path = new URL(url, location.href).pathname.replace(/^\/api/, '');
    calls.push({ path, ...options });
    return routes[path]();
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function open(path) {
  render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider><App /></AuthProvider>
    </MemoryRouter>,
  );
}

function fill(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function signIn(path = '/settings/notifications') {
  open(path);
  await screen.findByRole('heading', { name: 'Sign in' });
  fill('Email address', email);
  fill('Password', password);
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

test('a signed-out visitor cannot open reports or reuse prototype credentials', async () => {
  localStorage.setItem('verdance.accounts', 'obsolete');
  sessionStorage.setItem('verdance.session', 'obsolete');
  open('/reports');
  await screen.findByRole('heading', { name: 'Sign in' });
  expect(screen.queryByText('Private session')).toBeNull();
  expect(screen.queryByText(/browser-only accounts/i)).toBeNull();
  expect(localStorage.getItem('verdance.accounts')).toBeNull();
  expect(sessionStorage.getItem('verdance.session')).toBeNull();
  expect(calls).toHaveLength(0);
});

test('invalid login input stays local and a rejected login stays on the form', async () => {
  routes['/auth/login'] = () => json({ error: 'Incorrect email or password.' }, 401);
  open('/login');
  const submit = await screen.findByRole('button', { name: 'Sign in' });
  fireEvent.click(submit);
  screen.getByText('Enter your email address.');
  screen.getByText('Enter your password.');
  expect(calls).toHaveLength(0);
  fill('Email address', email);
  fill('Password', password);
  fireEvent.click(submit);
  expect((await screen.findByRole('alert')).textContent).toMatch(/Incorrect email/);
  expect(submit.disabled).toBe(false);
  expect(calls.map(c => c.path)).toEqual(['/auth/login']);
});

test('registration validates confirmation and can retry after a connection failure without sending a role', async () => {
  routes['/auth/register'] = () => { throw new TypeError('offline'); };
  open('/register');
  const submit = await screen.findByRole('button', { name: 'Create account' });
  fill('Full name', 'Test Viewer');
  fill('Work email', email);
  fill('Password', password);
  fill('Confirm password', 'different');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(submit);
  screen.getByText('Passwords do not match.');
  expect(calls).toHaveLength(0);
  fill('Confirm password', password);
  fireEvent.click(submit);
  expect((await screen.findByRole('alert')).textContent).toMatch(/Cannot reach/);
  expect(submit.disabled).toBe(false);
  expect(JSON.parse(calls[0].body)).toEqual({ name: 'Test Viewer', email, password, organisation: '' });
  routes['/auth/register'] = () => json({ error: 'Unable to create this account. Try signing in.' }, 409);
  fireEvent.click(submit);
  await screen.findByText(/Unable to create this account/);
  expect(calls.map(c => c.path)).toEqual(['/auth/register', '/auth/register']);
});

test('a viewer returns to the requested page with read-only rules and can sign out', async () => {
  await signIn();
  await screen.findByText('No shared rules yet.');
  expect(screen.queryByRole('button', { name: 'Add rule' })).toBeNull();
  expect(calls.find(c => c.path === '/stations').headers.Authorization).toBe('Bearer test-session');
  for (const storage of [localStorage, sessionStorage]) {
    expect(JSON.stringify(storage)).not.toContain('test-session');
    expect(JSON.stringify(storage)).not.toContain(password);
  }
  fireEvent.click(screen.getByRole('button', { name: 'Sign out on all devices' }));
  await screen.findByRole('heading', { name: 'Sign in' });
  expect(calls.find(c => c.path === '/auth/logout').method).toBe('POST');
  expect(screen.queryByText('Shared alert rules')).toBeNull();
});

test('the administrator can open the alert rule form', async () => {
  routes['/auth/login'] = () => json({
    token: 'test-admin', expiresAt: Date.now() + 900000,
    user: { id: 'admin', name: 'Test Admin', email, role: 'Environmental Administrator' },
  });
  await signIn();
  fireEvent.click(await screen.findByRole('button', { name: 'Add rule' }));
  screen.getByLabelText('Station and sensor');
});

test('a protected 401 clears the private screen and returns to a clean sign-in form', async () => {
  routes['/stations'] = () => json({ error: 'Expired' }, 401);
  await signIn();
  await waitFor(() => expect(calls.some(c => c.path === '/stations')).toBe(true));
  await screen.findByRole('heading', { name: 'Sign in' });
  expect(screen.queryByText('Please sign in again.')).toBeNull();
  expect(screen.queryByText('Shared alert rules')).toBeNull();
});

test('a failed station request can recover without a second login', async () => {
  routes['/stations'] = () => json({ error: 'Temporarily unavailable.' }, 503);
  await signIn();
  await screen.findByText('Could not load monitoring stations');
  routes['/stations'] = () => json([station]);
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByText('No shared rules yet.');
  expect(calls.filter(c => c.path === '/auth/login')).toHaveLength(1);
});

test.each([
  ['missing rows', () => json({ ...summary(), rows: undefined })],
  ['incomplete statistics', () => json({ ...summary(), rows: [
    { sensorId: 's1', ts: Date.now(), count: 1, sum: { aqi: 25 } },
  ] })],
  ['lost connection', () => { throw new TypeError('offline'); }],
])('history recovers after %s without crashing the portal', async (_, failedRequest) => {
  routes['/readings/summary'] = failedRequest;
  await signIn();
  const retry = await screen.findByRole('button', { name: 'Retry' });
  routes['/readings/summary'] = () => json(summary());
  fireEvent.click(retry);
  await screen.findByText('No stored readings yet.');
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull());
});

test('empty reports explain why a file cannot be downloaded', async () => {
  await signIn('/reports');
  fireEvent.click(await screen.findByRole('button', { name: 'Export data' }));
  fireEvent.click(screen.getByRole('button', { name: 'Download' }));
  screen.getByText('No stored readings for these datasets and dates.');
  screen.getByRole('dialog');
});

test('a recorded air sample can be exported from the reports dialog', async () => {
  // jsdom has no layout engine or real downloads.
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const downloads = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    downloads.push(this.download);
  });
  const makeUrl = vi.fn(() => 'blob:report');
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = makeUrl;
    static revokeObjectURL() {}
  });
  routes['/readings/summary'] = () => json({ ...summary(), rows: [{
    sensorId: 's1', ts: Math.floor(Date.now() / 3600000) * 3600000, count: 1,
    sum: { aqi: 42 }, min: { aqi: 42 }, max: { aqi: 42 },
  }] });
  await signIn('/reports');
  fireEvent.click(await screen.findByRole('button', { name: 'Export data' }));
  fireEvent.click(screen.getByRole('button', { name: 'Download' }));
  expect(downloads).toHaveLength(1);
  expect(downloads[0]).toMatch(/^verdance-simulated-.*\.csv$/);
  expect(makeUrl.mock.calls[0][0].type).toContain('text/csv');
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the page date picker updates the top bar and supports keyboard dismissal', async () => {
  await signIn('/reports');
  const page = within(await screen.findByRole('main'));
  const trigger = await page.findByRole('button', { name: 'Last 7 days UTC' });
  fireEvent.click(trigger);
  const panel = screen.getByRole('dialog', { name: 'Choose date range' });
  expect(within(panel).getByText('Apply range')).toBeTruthy();
  fireEvent.click(within(panel).getByText('Last 30 days'));
  expect(screen.queryByRole('dialog')).toBeNull();
  const topButton = screen.getAllByRole('button', { name: 'Last 30 days UTC' })
    .find(button => !button.closest('main'));
  fireEvent.click(topButton);
  screen.getByRole('dialog', { name: 'Choose date range' });
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});
