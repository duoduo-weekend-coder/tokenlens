// Content script — runs on https://chatgpt.com/codex/cloud/settings/analytics
// Captures 5h/weekly usage limit data via two strategies:
//   1. Fetch interception (catches the raw API response)
//   2. DOM parsing (fallback, reads text the page renders)

(function () {
  // --- Strategy 1: intercept fetch responses ---
  const origFetch = window.fetch;
  window.fetch = async function (...args) {
    const response = await origFetch.apply(this, args);
    const url = typeof args[0] === 'string' ? args[0] : (args[0]?.url ?? '');

    // Only inspect responses that could be usage/limits data
    if (/usage|limit|analytics|codex/i.test(url)) {
      try {
        const clone = response.clone();
        const data  = await clone.json();
        const limits = extractFromAPIResponse(data);
        if (limits) saveToStorage(limits);
      } catch { /* non-JSON or parse error — ignore */ }
    }

    return response;
  };

  // --- Strategy 2: DOM parsing after React renders ---
  function parseDOM() {
    const text = document.body.innerText;

    // Match the two blocks the page renders, e.g.:
    //   "5 hour usage limit\n95% remaining\nResets Apr 26, 2026 2:08 AM"
    const fiveHour = extractBlock(text, /5.?hour usage limit/i);
    const weekly   = extractBlock(text, /weekly usage limit/i);

    if (fiveHour || weekly) {
      saveToStorage({ fiveHour, weekly, source: 'dom' });
    }
  }

  function extractBlock(text, titleRe) {
    const idx = text.search(titleRe);
    if (idx === -1) return null;
    const slice = text.slice(idx, idx + 200);

    const pctMatch   = slice.match(/(\d+)%\s*remaining/i);
    const resetMatch = slice.match(/Resets\s+([\w]+\s+[\w]+\s+\d+,\s+\d{4}\s+[\d:]+\s*[AP]M)/i);

    if (!pctMatch) return null;
    return {
      percentRemaining: parseInt(pctMatch[1], 10),
      percentUsed:      100 - parseInt(pctMatch[1], 10),
      resetAt:          resetMatch ? resetMatch[1].trim() : null,
    };
  }

  // Try to extract from a JSON API response (field names are guesses;
  // the interceptor will match whichever format OpenAI actually uses)
  function extractFromAPIResponse(data) {
    if (!data || typeof data !== 'object') return null;

    // Common patterns seen in OpenAI internal APIs
    const candidates = [
      data.usage_limits,
      data.limits,
      data.codex_limits,
      data,
    ].filter(Boolean);

    for (const obj of candidates) {
      const fiveHour = findLimitEntry(obj, /five.?hour|5.?hour|hourly/i);
      const weekly   = findLimitEntry(obj, /week/i);
      if (fiveHour || weekly) {
        return { fiveHour, weekly, source: 'api', rawUrl: undefined };
      }
    }
    return null;
  }

  function findLimitEntry(obj, re) {
    if (!obj || typeof obj !== 'object') return null;

    // Direct key match
    for (const key of Object.keys(obj)) {
      if (re.test(key)) {
        const val = obj[key];
        return normaliseLimitEntry(val);
      }
    }

    // Array of typed entries
    if (Array.isArray(obj)) {
      const entry = obj.find(item => item && re.test(item.type || item.name || item.period || ''));
      if (entry) return normaliseLimitEntry(entry);
    }

    return null;
  }

  function normaliseLimitEntry(val) {
    if (!val || typeof val !== 'object') return null;
    const pctRemaining =
      val.percent_remaining ?? val.percentRemaining ??
      val.remaining_percent ?? val.remaining ?? null;
    const resetAt =
      val.reset_at ?? val.resets_at ?? val.reset ?? val.resetAt ?? null;
    if (pctRemaining == null) return null;
    return {
      percentRemaining: Math.round(pctRemaining),
      percentUsed:      Math.round(100 - pctRemaining),
      resetAt:          resetAt ? new Date(resetAt).toISOString() : null,
    };
  }

  function saveToStorage(limits) {
    chrome.storage.local.set({
      openai_codex_limits: { ...limits, capturedAt: Date.now() },
    });
  }

  // Observe DOM until both cards render, then parse
  let domParsed = false;
  const observer = new MutationObserver(() => {
    if (domParsed) return;
    const text = document.body.innerText;
    if (/5.?hour usage limit/i.test(text) && /weekly usage limit/i.test(text)) {
      domParsed = true;
      observer.disconnect();
      parseDOM();
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true });

  // Also try after a fixed delay as a safety net
  setTimeout(() => { if (!domParsed) parseDOM(); }, 3000);
})();
