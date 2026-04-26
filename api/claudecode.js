const SERVER = 'http://localhost:27892';

export async function fetchFromServer() {
  try {
    const res = await fetch(`${SERVER}/usage`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function isServerRunning() {
  try {
    const res = await fetch(`${SERVER}/health`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

export const DASHBOARD_LINKS = [
  { label: 'API Usage', url: 'https://platform.claude.com/settings/usage' },
];
