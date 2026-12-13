const apiBase = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api').replace(/\/$/, '');

export async function getApiStatus() {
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
