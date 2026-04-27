import * as openai     from './api/openai.js';
import * as anthropic  from './api/anthropic.js';
import * as gemini     from './api/gemini.js';
import * as kimi       from './api/kimi.js';
import * as claudecode from './api/claudecode.js';

const PROVIDERS = [
  {
    id: 'openai',
    name: 'OpenAI',
    module: openai,
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style="color:#10a37f"><path d="M22.28 9.27a5.86 5.86 0 0 0-.5-4.8 6 6 0 0 0-6.44-2.86A5.86 5.86 0 0 0 10.9 0a6 6 0 0 0-5.72 4.15 5.86 5.86 0 0 0-3.92 2.84 6 6 0 0 0 .73 7.02 5.86 5.86 0 0 0 .5 4.8 6 6 0 0 0 6.44 2.86A5.86 5.86 0 0 0 13.1 24a6 6 0 0 0 5.72-4.15 5.86 5.86 0 0 0 3.92-2.84 6 6 0 0 0-.73-7.02l.27-.72zM13.1 22.5a4.5 4.5 0 0 1-2.89-1.05l.14-.08 4.8-2.77a.77.77 0 0 0 .39-.68v-6.77l2.03 1.17a.07.07 0 0 1 .04.05v5.6a4.5 4.5 0 0 1-4.51 4.53zM3.62 18.38a4.5 4.5 0 0 1-.54-3.03l.14.09 4.8 2.77a.78.78 0 0 0 .78 0l5.86-3.38v2.35a.07.07 0 0 1-.03.06L9.8 20.06a4.5 4.5 0 0 1-6.18-1.68zM2.46 7.87a4.5 4.5 0 0 1 2.35-1.98v5.7a.77.77 0 0 0 .39.67l5.85 3.38-2.03 1.17a.07.07 0 0 1-.07 0L4.1 14.1a4.5 4.5 0 0 1-1.64-6.23zm16.69 3.87L13.3 8.35l2.03-1.17a.07.07 0 0 1 .07 0l4.85 2.8a4.5 4.5 0 0 1-.68 8.12v-5.7a.77.77 0 0 0-.42-.66zm2.02-3.04l-.14-.09-4.8-2.77a.78.78 0 0 0-.78 0L9.6 9.22V6.87a.07.07 0 0 1 .03-.06l4.84-2.8a4.5 4.5 0 0 1 6.7 4.69zM8.57 12.85 6.54 11.7a.07.07 0 0 1-.04-.06V6.05a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.8 2.77a.77.77 0 0 0-.39.68l-.02 6.76.04-.04zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3z"/></svg>`,
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    module: anthropic,
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style="color:#d97706"><path d="M17.3 3H14l-5 18h3.3l1.1-4H19l1.1 4H23L17.3 3zm-3.1 11.5 1.8-6.8 1.8 6.8h-3.6zM10 3H6.7L1 21h3.3l1.1-4H11l-1-3.5H6.7L8.4 7l2.2 8H14L10 3z"/></svg>`,
  },
  {
    id: 'gemini',
    name: 'Gemini',
    module: gemini,
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" fill="#4285f4"/><path d="M12 6c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm0 10c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4z" fill="#4285f4" opacity=".6"/><circle cx="12" cy="12" r="2" fill="#4285f4"/></svg>`,
  },
  {
    id: 'kimi',
    name: 'Kimi',
    module: kimi,
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style="color:#6366f1"><path d="M12 2a10 10 0 1 0 0 20A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm-1-5h2v2h-2zm0-8h2v6h-2z"/></svg>`,
  },
];

function maskKey(key) {
  if (!key || key.length < 8) return '••••••••';
  return key.slice(0, 4) + '••••' + key.slice(-4);
}

function formatTokens(n) {
  if (n == null || n === 0) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return `${n}`;
}

function formatCost(n) {
  if (n == null) return null;
  return n < 0.01 ? '<$0.01' : `$${n.toFixed(2)}`;
}

const LINK_ICON = `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;

// --- Claude Code card (local server) ---

function timeUntil(isoStr) {
  const ms = new Date(isoStr) - Date.now();
  if (ms <= 0) return 'now';
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (h >= 24) return `${Math.ceil(h / 24)}d`;
  if (h > 0)   return `${h}h ${m}m`;
  return `${m}m`;
}

// Format a reset time as an absolute date string e.g. "Apr 26, 2:08 AM"
// resetAt may be an ISO string (from API) or already human-readable text (from DOM scrape)
function formatResetDate(resetAt) {
  if (!resetAt) return null;
  // Already human-readable (DOM-scraped): "Apr 26, 2026 2:08 AM"
  if (typeof resetAt === 'string' && !/^\d{4}-/.test(resetAt) && !resetAt.includes('T')) {
    // Trim year for brevity: "Apr 26, 2026 2:08 AM" → "Apr 26, 2:08 AM"
    return resetAt.replace(/,\s*\d{4}/, '');
  }
  // ISO string — format in local timezone
  try {
    return new Date(resetAt).toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
  } catch { return null; }
}

function buildClaudeCodeCard(state) {
  const { status, data } = state;

  let dotClass, rows = [];
  const links = claudecode.DASHBOARD_LINKS
    .map(l => `<a class="dash-btn" href="${l.url}" target="_blank" rel="noopener">${LINK_ICON}${l.label}</a>`)
    .join('');

  const icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style="color:#a78bfa"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/></svg>`;

  if (status === 'checking') {
    dotClass = 'checking';
    rows.push(`<div class="card-meta">Reading ~/.claude/projects…</div>`);
  } else if (!data) {
    dotClass = 'empty';
    rows.push(`<div class="card-meta muted">Server offline</div>`);
    rows.push(`<div class="card-meta muted" style="font-size:10px">Run: <code>node server/index.js</code></div>`);
  } else {
    dotClass = 'ok';

    const bar = (pct, color) =>
      `<div class="usage-bar-wrap"><div class="usage-bar" style="width:${Math.min(pct,100)}%;background:${color}"></div></div>`;

    // 5-hour window
    const fiveReset = data.resetTimes.fiveHour
      ? formatResetDate(data.resetTimes.fiveHour)
      : null;
    rows.push(`<div class="card-meta bar-label">
      <span class="bar-name">5h</span>
      <span>${formatTokens(data.fiveHour.output_tokens) ?? '0'}tok · ${formatCost(data.fiveHour.cost_usd)}</span>
      ${fiveReset ? `<span class="reset-time">${fiveReset}</span>` : '<span class="reset-time muted">no recent activity</span>'}
    </div>`);
    rows.push(bar(data.fiveHour.pctOfWeek ?? 0, '#f472b6'));

    // Weekly window
    const weekReset = formatResetDate(data.resetTimes.week);
    rows.push(`<div class="card-meta bar-label">
      <span class="bar-name">Weekly</span>
      <span>${formatTokens(data.week.output_tokens) ?? '0'}tok · ${formatCost(data.week.cost_usd)}</span>
      ${weekReset ? `<span class="reset-time">${weekReset}</span>` : ''}
    </div>`);
    rows.push(bar(data.week.pctOfMonth ?? 0, '#34d399'));
  }

  return `
    <div class="card cc-card" data-provider="claudecode">
      <div class="card-icon">${icon}</div>
      <div class="card-body">
        <div class="card-header">
          <span class="card-name">Claude Code</span>
          <span class="status-dot ${dotClass}"></span>
        </div>
        ${rows.join('')}
        <div class="card-links">${links}</div>
      </div>
    </div>`;
}

// --- Cloud provider cards ---

function buildCard(provider, state) {
  const { id, name, icon, module } = provider;
  const { status, session, keyStatus, keyUsage, apiKey } = state;

  let dotClass, rows = [];

  if (status === 'checking') {
    dotClass = 'checking';
    rows.push(`<div class="card-meta">Checking…</div>`);
  } else {
    const hasSession = session !== null;
    const hasKey = !!apiKey;

    if (!hasSession && !hasKey) {
      dotClass = 'empty';
      rows.push(`<div class="card-meta muted">Not signed in · no API key</div>`);
    } else {
      dotClass = hasSession || keyStatus === 'ok' ? 'ok' : 'error';

      if (hasSession) {
        const parts = [];
        if (session.email) parts.push(`<span class="tag tag-session">${session.email}</span>`);
        if (session.plan)  parts.push(`<span class="tag">${session.plan}</span>`);
        if (session.monthCost != null) parts.push(`<span class="tag tag-cost">$${session.monthCost} this month</span>`);
        if (parts.length) rows.push(`<div class="card-tags">${parts.join('')}</div>`);

        // Codex usage limits (captured by content script from the analytics page)
        const cl = session.codexLimits;
        if (cl?.fiveHour || cl?.weekly) {
          const limitBar = (entry, label, color) => {
            if (!entry) return '';
            const used     = entry.percentUsed ?? (100 - (entry.percentRemaining ?? 0));
            const rem      = entry.percentRemaining ?? (100 - used);
            const resetStr = formatResetDate(entry.resetAt);
            return `
              <div class="card-meta bar-label">
                <span class="bar-name">${label}</span>
                <span>${rem}% left</span>
                ${resetStr ? `<span class="reset-time">${resetStr}</span>` : ''}
              </div>
              <div class="usage-bar-wrap">
                <div class="usage-bar" style="width:${Math.min(used,100)}%;background:${color}"></div>
              </div>`;
          };
          rows.push(limitBar(cl.fiveHour, '5h limit',    '#f472b6'));
          rows.push(limitBar(cl.weekly,   'Weekly',      '#34d399'));
          if (cl.stale) rows.push(`<div class="card-meta muted" style="font-size:10px">Cached · <a class="inline-link" href="https://chatgpt.com/codex/cloud/settings/analytics#usage" target="_blank">refresh</a></div>`);
        } else if (hasSession) {
          rows.push(`<div class="card-meta muted" style="font-size:10px">Visit <a class="inline-link" href="https://chatgpt.com/codex/cloud/settings/analytics#usage" target="_blank">analytics page</a> to load limits</div>`);
        }
      }

      if (hasKey) {
        const tokenStr = formatTokens(keyUsage?.todayTokens);
        const keyInfo  = tokenStr ? `${maskKey(apiKey)} · Today: ${tokenStr}tok` : maskKey(apiKey);
        const dot      = keyStatus === 'ok' ? '🟢' : keyStatus === 'error' ? '🔴' : '⚪';
        rows.push(`<div class="card-meta">${dot} ${keyInfo}</div>`);
      }
    }
  }

  const links = module.DASHBOARD_LINKS
    .map(l => `<a class="dash-btn" href="${l.url}" target="_blank" rel="noopener">${LINK_ICON}${l.label}</a>`)
    .join('');

  return `
    <div class="card" data-provider="${id}">
      <div class="card-icon">${icon}</div>
      <div class="card-body">
        <div class="card-header">
          <span class="card-name">${name}</span>
          <span class="status-dot ${dotClass}"></span>
        </div>
        ${rows.join('')}
        <div class="card-links">${links}</div>
      </div>
    </div>`;
}

async function loadKeys() {
  return new Promise(resolve =>
    chrome.storage.local.get(PROVIDERS.map(p => `key_${p.id}`), resolve)
  );
}

async function checkProvider(provider, apiKey, states, render) {
  const { id, module } = provider;
  states[id] = { status: 'checking', session: null, keyStatus: null, keyUsage: null, apiKey };
  render();

  const [sessionResult, validResult, usageResult] = await Promise.allSettled([
    module.fetchFromSession(),
    apiKey ? module.validateKey(apiKey) : Promise.resolve(null),
    apiKey ? module.fetchUsage(apiKey)  : Promise.resolve(null),
  ]);

  const session = sessionResult.status === 'fulfilled' ? sessionResult.value : null;
  const valid   = validResult.status   === 'fulfilled' ? validResult.value   : false;
  const usage   = usageResult.status   === 'fulfilled' ? usageResult.value   : null;

  states[id] = {
    status:    'done',
    session,
    keyStatus: apiKey ? (valid ? 'ok' : 'error') : null,
    keyUsage:  usage,
    apiKey,
  };
  render();
}

async function run() {
  const container   = document.getElementById('cards-container');
  const lastUpdated = document.getElementById('last-updated');
  const refreshBtn  = document.getElementById('refresh-btn');

  // State
  const ccState = { status: 'idle', data: null };
  const states  = {};
  PROVIDERS.forEach(p => { states[p.id] = { status: 'idle', session: null, keyStatus: null, keyUsage: null, apiKey: '' }; });

  function render() {
    container.innerHTML =
      buildClaudeCodeCard(ccState) +
      PROVIDERS.map(p => buildCard(p, states[p.id])).join('');
  }

  document.getElementById('settings-btn').addEventListener('click', () => chrome.runtime.openOptionsPage());

  async function refresh() {
    refreshBtn.classList.add('spinning');
    refreshBtn.disabled = true;

    // Claude Code local server + cloud providers in parallel
    ccState.status = 'checking';
    render();

    const stored = await loadKeys();

    const [ccResult, ...providerResults] = await Promise.allSettled([
      claudecode.fetchFromServer(),
      ...PROVIDERS.map(p => checkProvider(p, stored[`key_${p.id}`] || '', states, render)),
    ]);

    ccState.status = 'done';
    ccState.data   = ccResult.status === 'fulfilled' ? ccResult.value : null;
    render();

    lastUpdated.textContent = 'Updated ' + new Date().toLocaleTimeString();
    refreshBtn.classList.remove('spinning');
    refreshBtn.disabled = false;
  }

  refreshBtn.addEventListener('click', refresh);
  await refresh();
}

run();
