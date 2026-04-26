const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1';

// --- Session-based (logged-in via browser) ---

export async function fetchFromSession() {
  try {
    // Fetch the Gemini app page — Google embeds account info in the initial payload
    const res = await fetch('https://gemini.google.com/app', {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const html = await res.text();

    // Google embeds the signed-in email in the page HTML
    const emailMatch = html.match(/"([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})"/);
    const email = emailMatch?.[1] || null;

    return email ? { email, plan: null, monthCost: null } : null;
  } catch {
    return null;
  }
}

// --- API key-based ---

export async function validateKey(apiKey) {
  const res = await fetch(`${GEMINI_BASE}/models?key=${encodeURIComponent(apiKey)}`);
  return res.ok;
}

export async function fetchUsage(_apiKey) {
  return { todayTokens: null };
}

export const DASHBOARD_LINKS = [
  { label: 'Gemini App',  url: 'https://gemini.google.com/app' },
  { label: 'AI Studio',   url: 'https://aistudio.google.com/' },
];
