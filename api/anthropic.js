const ANTHROPIC_BASE = 'https://api.anthropic.com/v1';

async function tryJSON(url) {
  try {
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// --- Session-based (logged-in via browser) ---

export async function fetchFromSession() {
  // Try known and candidate endpoints across both domains
  const candidates = [
    { url: 'https://platform.claude.com/api/me',                  emailFields: ['email', 'email_address'] },
    { url: 'https://platform.claude.com/api/user',                emailFields: ['email', 'email_address'] },
    { url: 'https://claude.ai/api/auth/current_account',          emailFields: ['email_address', 'email'] },
    { url: 'https://claude.ai/api/me',                            emailFields: ['email', 'email_address'] },
    { url: 'https://claude.ai/api/account',                       emailFields: ['email', 'email_address'] },
  ];

  for (const { url, emailFields } of candidates) {
    const data = await tryJSON(url);
    if (!data) continue;
    const email = emailFields.reduce((found, f) => found || data[f] || null, null);
    if (email || data.id || data.uuid) {
      return { email: email || 'Signed in', plan: null, monthCost: null };
    }
  }

  // Fallback: check if auth cookies exist for either domain
  // If cookies are present the user is logged in even if we can't get the email
  const [aiCookies, platformCookies] = await Promise.all([
    chrome.cookies.getAll({ domain: 'claude.ai' }),
    chrome.cookies.getAll({ domain: 'platform.claude.com' }),
  ]);

  const authCookiePatterns = /session|token|auth|login|user|account/i;
  const hasAuth =
    aiCookies.some(c => authCookiePatterns.test(c.name)) ||
    platformCookies.some(c => authCookiePatterns.test(c.name));

  if (hasAuth) return { email: 'Signed in', plan: null, monthCost: null };

  return null;
}

// --- API key-based ---

export async function validateKey(apiKey) {
  const res = await fetch(`${ANTHROPIC_BASE}/models`, {
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
  });
  return res.ok;
}

export async function fetchUsage(_apiKey) {
  return { todayTokens: null };
}

export const DASHBOARD_LINKS = [
  { label: 'Usage', url: 'https://platform.claude.com/workspaces/wrkspc_01PeZmFuXTSpsk9F4tAhtCR7/cost?group_by=key_id' },
];
