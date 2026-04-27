const OPENAI_BASE = 'https://api.openai.com/v1';
const DASHBOARD_BASE = 'https://api.openai.com/dashboard/billing';

// --- Session-based (logged-in via browser) ---

export async function fetchFromSession() {
  try {
    // Exchange ChatGPT browser session for an access token
    const sessionRes = await fetch('https://chatgpt.com/api/auth/session', {
      credentials: 'include',
    });
    if (!sessionRes.ok) return null;
    const { accessToken, user } = await sessionRes.json();
    if (!accessToken) return null;

    const now = new Date();
    const startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const endDate = now.toISOString().split('T')[0];

    const [subRes, usageRes] = await Promise.allSettled([
      fetch(`${DASHBOARD_BASE}/subscription`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
      fetch(`${DASHBOARD_BASE}/usage?start_date=${startDate}&end_date=${endDate}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
    ]);

    const result = { email: user?.email, plan: null, monthCost: null, codexLimits: null };

    if (subRes.status === 'fulfilled' && subRes.value.ok) {
      const sub = await subRes.value.json();
      result.plan = sub.plan?.title || sub.plan?.id || null;
    }

    if (usageRes.status === 'fulfilled' && usageRes.value.ok) {
      const usage = await usageRes.value.json();
      result.monthCost = (usage.total_usage / 100).toFixed(2);
    }

    // Read Codex limits captured by the content script (cached from last page visit)
    result.codexLimits = await readCodexLimits();

    return result;
  } catch {
    return null;
  }
}

function readCodexLimits() {
  return new Promise(resolve => {
    chrome.storage.local.get('openai_codex_limits', ({ openai_codex_limits }) => {
      if (!openai_codex_limits) return resolve(null);
      // Treat cache as stale after 30 minutes
      const age = Date.now() - (openai_codex_limits.capturedAt || 0);
      if (age > 30 * 60 * 1000) return resolve({ stale: true, ...openai_codex_limits });
      resolve(openai_codex_limits);
    });
  });
}

// --- API key-based ---

export async function validateKey(apiKey) {
  try {
    const res = await fetch(`${OPENAI_BASE}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchUsage(apiKey) {
  try {
    const today = new Date().toISOString().split('T')[0];
    const res = await fetch(`${OPENAI_BASE}/usage?date=${today}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return { todayTokens: null };
    const data = await res.json();
    const todayTokens = (data.data || []).reduce(
      (sum, d) => sum + (d.n_context_tokens_total || 0) + (d.n_generated_tokens_total || 0),
      0
    );
    return { todayTokens };
  } catch {
    return { todayTokens: null };
  }
}

export const DASHBOARD_LINKS = [
  { label: 'Usage', url: 'https://chatgpt.com/codex/cloud/settings/analytics#usage' },
];
