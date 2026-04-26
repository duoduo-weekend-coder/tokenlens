const KIMI_BASE = 'https://api.moonshot.cn/v1';

// --- Session-based (logged-in via browser) ---

export async function fetchFromSession() {
  try {
    const res = await fetch('https://kimi.moonshot.cn/api/user', {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const user = await res.json();

    return {
      email: user?.email || user?.phone || user?.username || null,
      plan: user?.membership?.type || null,
      monthCost: null,
    };
  } catch {
    return null;
  }
}

// --- API key-based ---

export async function validateKey(apiKey) {
  const res = await fetch(`${KIMI_BASE}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  return res.ok;
}

export async function fetchUsage(_apiKey) {
  return { todayTokens: null };
}

export const DASHBOARD_LINKS = [
  { label: 'Kimi Chat',   url: 'https://kimi.moonshot.cn/' },
  { label: 'API Console', url: 'https://platform.moonshot.cn/console/info' },
];
