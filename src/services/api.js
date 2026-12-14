const isLoopback = host => host === 'localhost' || host.endsWith('.localhost')
  || host === '[::1]' || /^127\.\d+\.\d+\.\d+$/.test(host);

export function resolveApiBase(setting, pageHost) {
  const localPage = isLoopback(pageHost);
  const value = setting?.trim() || (localPage ? 'http://127.0.0.1:5000/api' : '');
  try {
    const url = new URL(value);
    const localApi = isLoopback(url.hostname.replace(/\.$/, ''));
    if (localApi && !localPage) return null;
    if (url.protocol !== 'https:' && !(localApi && url.protocol === 'http:')) return null;
    if (url.username || url.password || url.search || url.hash || !/^\/api\/?$/.test(url.pathname)) return null;
    return url.origin + '/api';
  } catch {
    return null;
  }
}

const apiBase = resolveApiBase(import.meta.env.VITE_API_URL, window.location.hostname);
export const apiOrigin = apiBase ? new URL(apiBase).origin : null;

export async function getApiStatus() {
  if (!apiBase) throw new Error('Check the VITE_API_URL setting.');
  const response = await fetch(apiBase + '/ready', {
    signal: AbortSignal.timeout(6000),
    cache: 'no-store',
  });
  if (response.status === 503) return 'unavailable';
  if (!response.ok) throw new Error('Could not check the Verdance API.');
  const result = await response.json();
  if (result.status !== 'ready') throw new Error('Unexpected readiness response.');
  return result.status;
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  if (!apiBase) throw new Error('Check the VITE_API_URL setting.');
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  let response;
  try {
    response = await fetch(apiBase + path, {
      method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
      cache: 'no-store', redirect: 'error',
    });
  } catch {
    throw new Error('Cannot reach the Verdance API. Check the connection and try again.');
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error || 'Verdance API unavailable. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}
