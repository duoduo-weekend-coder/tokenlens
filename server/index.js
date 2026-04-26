#!/usr/bin/env node
'use strict';

const http     = require('http');
const fs       = require('fs');
const path     = require('path');
const readline = require('readline');
const os       = require('os');

const PORT       = 27892;
const CLAUDE_DIR = path.join(os.homedir(), '.claude', 'projects');

// Pricing per million tokens (USD).
const PRICING = {
  'claude-opus-4':     { input: 15,   output: 75,   cacheWrite: 18.75, cacheRead: 1.50 },
  'claude-sonnet-4':   { input: 3,    output: 15,   cacheWrite: 3.75,  cacheRead: 0.30 },
  'claude-haiku-4':    { input: 0.80, output: 4,    cacheWrite: 1.00,  cacheRead: 0.08 },
  'claude-3-opus':     { input: 15,   output: 75,   cacheWrite: 18.75, cacheRead: 1.50 },
  'claude-3-5-sonnet': { input: 3,    output: 15,   cacheWrite: 3.75,  cacheRead: 0.30 },
  'claude-3-5-haiku':  { input: 0.80, output: 4,    cacheWrite: 1.00,  cacheRead: 0.08 },
  'claude-3-haiku':    { input: 0.25, output: 1.25, cacheWrite: 0.30,  cacheRead: 0.03 },
};

function getPricing(model) {
  if (!model) return null;
  const keys = Object.keys(PRICING).sort((a, b) => b.length - a.length);
  for (const key of keys) if (model.includes(key)) return PRICING[key];
  if (model.includes('opus'))   return PRICING['claude-opus-4'];
  if (model.includes('sonnet')) return PRICING['claude-sonnet-4'];
  if (model.includes('haiku'))  return PRICING['claude-haiku-4'];
  return null;
}

function calcCost(usage, model) {
  const p = getPricing(model);
  if (!p) return 0;
  const M = 1_000_000;
  return (
    (usage.input_tokens                 || 0) / M * p.input      +
    (usage.output_tokens                || 0) / M * p.output     +
    (usage.cache_creation_input_tokens  || 0) / M * p.cacheWrite +
    (usage.cache_read_input_tokens      || 0) / M * p.cacheRead
  );
}

// Local calendar date string — avoids UTC timezone drift
function localDateStr(date = new Date()) {
  const d = new Date(date);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

// Next Monday midnight in local time
function nextMondayMidnight() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const daysUntilMonday = (8 - d.getDay()) % 7 || 7;
  d.setDate(d.getDate() + daysUntilMonday);
  return d;
}

function emptyPeriod() {
  return { input_tokens: 0, output_tokens: 0, cache_creation_tokens: 0, cache_read_tokens: 0, cost_usd: 0, sessions: 0 };
}

function addUsage(dest, usage, cost) {
  dest.input_tokens          += usage.input_tokens                || 0;
  dest.output_tokens         += usage.output_tokens               || 0;
  dest.cache_creation_tokens += usage.cache_creation_input_tokens || 0;
  dest.cache_read_tokens     += usage.cache_read_input_tokens     || 0;
  dest.cost_usd              += cost;
}

// Parse JSONL — returns array of { model, usage, timestamp (Date|null) }
// and the session's date string (from first timestamp or file mtime).
async function parseJSONL(filePath, mtimeFallback) {
  const records = [];
  let sessionDate = null;

  try {
    const rl = readline.createInterface({
      input: fs.createReadStream(filePath),
      crlfDelay: Infinity,
    });
    for await (const line of rl) {
      if (!line.trim()) continue;
      try {
        const obj = JSON.parse(line);
        const ts = obj.timestamp ? new Date(obj.timestamp) : null;

        // First valid timestamp becomes the session date
        if (!sessionDate && ts) sessionDate = localDateStr(ts);

        if (obj.type === 'assistant' && obj.message?.usage) {
          records.push({ model: obj.message.model || '', usage: obj.message.usage, ts });
        }
      } catch { /* skip malformed lines */ }
    }
  } catch { /* skip unreadable files */ }

  return { records, sessionDate: sessionDate || mtimeFallback };
}

function scanJSONLFiles(dir) {
  const files = [];
  try {
    for (const project of fs.readdirSync(dir)) {
      const projectPath = path.join(dir, project);
      try {
        if (!fs.statSync(projectPath).isDirectory()) continue;
        for (const f of fs.readdirSync(projectPath)) {
          if (f.endsWith('.jsonl')) files.push(path.join(projectPath, f));
        }
      } catch {}
    }
  } catch {}
  return files;
}

async function computeUsage() {
  const now           = new Date();
  const todayStr      = localDateStr(now);
  const monthStr      = todayStr.slice(0, 7);
  const fiveHourCutoff = new Date(now - 5 * 3600 * 1000);   // rolling 5h window
  const weekCutoff     = new Date(now - 7 * 24 * 3600 * 1000); // rolling 7 days

  const result = {
    today:   emptyPeriod(),
    month:   emptyPeriod(),
    allTime: emptyPeriod(),
    fiveHour: { ...emptyPeriod(), oldestTs: null },  // rolling 5-hour window
    week:     { ...emptyPeriod() },                   // rolling 7-day window
    byModel:  {},
    resetTimes: {
      today:    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString(),
      month:    new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString(),
      fiveHour: null,   // = oldest record in 5h window + 5h (computed below)
      week:     nextMondayMidnight().toISOString(),
    },
  };

  const files = scanJSONLFiles(CLAUDE_DIR);

  for (const filePath of files) {
    let stat;
    try { stat = fs.statSync(filePath); } catch { continue; }

    const mtimeDate = localDateStr(stat.mtime);
    const { records, sessionDate } = await parseJSONL(filePath, mtimeDate);
    if (records.length === 0) continue;

    const sessionMonth = sessionDate.slice(0, 7);

    // --- Session-level aggregation (for today/month/allTime) ---
    let sessionCost  = 0;
    const sessionUsage = {
      input_tokens: 0, output_tokens: 0,
      cache_creation_input_tokens: 0, cache_read_input_tokens: 0,
    };

    for (const { model, usage, ts } of records) {
      const cost = calcCost(usage, model);
      sessionCost += cost;
      sessionUsage.input_tokens                += usage.input_tokens                || 0;
      sessionUsage.output_tokens               += usage.output_tokens               || 0;
      sessionUsage.cache_creation_input_tokens += usage.cache_creation_input_tokens || 0;
      sessionUsage.cache_read_input_tokens     += usage.cache_read_input_tokens     || 0;

      // Per-model
      if (!result.byModel[model]) {
        result.byModel[model] = { input_tokens: 0, output_tokens: 0, cost_usd: 0 };
      }
      result.byModel[model].input_tokens  += usage.input_tokens  || 0;
      result.byModel[model].output_tokens += usage.output_tokens || 0;
      result.byModel[model].cost_usd      += cost;

      // --- Record-level: rolling 5-hour window ---
      // Uses actual record timestamp for precision
      if (ts && ts >= fiveHourCutoff) {
        addUsage(result.fiveHour, usage, cost);
        // Track oldest record in window — its +5h is when window first shrinks
        if (!result.fiveHour.oldestTs || ts < result.fiveHour.oldestTs) {
          result.fiveHour.oldestTs = ts;
        }
      }

      // --- Record-level: rolling 7-day window ---
      // Use record timestamp if available, otherwise fall back to session date
      const effectiveTs = ts || new Date(sessionDate);
      if (effectiveTs >= weekCutoff) {
        addUsage(result.week, usage, cost);
      }
    }

    // Bucket session into calendar periods
    addUsage(result.allTime, sessionUsage, sessionCost);
    result.allTime.sessions++;

    if (sessionMonth === monthStr) {
      addUsage(result.month, sessionUsage, sessionCost);
      result.month.sessions++;
    }
    if (sessionDate === todayStr) {
      addUsage(result.today, sessionUsage, sessionCost);
      result.today.sessions++;
    }
    // Week session counter (approximate via session date)
    const sessionTs = new Date(sessionDate);
    if (sessionTs >= weekCutoff) result.week.sessions++;
  }

  // 5-hour reset = oldest record timestamp + 5 hours
  if (result.fiveHour.oldestTs) {
    result.resetTimes.fiveHour = new Date(result.fiveHour.oldestTs.getTime() + 5 * 3600 * 1000).toISOString();
  }
  delete result.fiveHour.oldestTs;

  // Round all costs
  for (const key of ['today', 'month', 'allTime', 'fiveHour', 'week']) {
    result[key].cost_usd = Math.round(result[key].cost_usd * 10000) / 10000;
  }
  for (const m of Object.keys(result.byModel)) {
    result.byModel[m].cost_usd = Math.round(result.byModel[m].cost_usd * 10000) / 10000;
  }

  // Today as % of month (cost-based)
  result.today.pctOfMonth = result.month.cost_usd > 0
    ? Math.round((result.today.cost_usd / result.month.cost_usd) * 100) : 0;

  // 5h output tokens as % of weekly output tokens (relative scale)
  result.fiveHour.pctOfWeek = result.week.output_tokens > 0
    ? Math.round((result.fiveHour.output_tokens / result.week.output_tokens) * 100) : 0;

  // Weekly output tokens as % of monthly output tokens (relative scale)
  result.week.pctOfMonth = result.month.output_tokens > 0
    ? Math.round((result.week.output_tokens / result.month.output_tokens) * 100) : 0;

  result.filesScanned = files.length;
  result.lastUpdated  = new Date().toISOString();
  return result;
}

let _cache = null, _cacheAt = 0;
async function getUsage() {
  if (_cache && Date.now() - _cacheAt < 30_000) return _cache;
  _cache   = await computeUsage();
  _cacheAt = Date.now();
  return _cache;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'GET') { res.writeHead(405); res.end('{}'); return; }

  if (req.url === '/usage') {
    try {
      res.writeHead(200);
      res.end(JSON.stringify(await getUsage()));
    } catch (e) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: e.message }));
    }
  } else if (req.url === '/health') {
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true, port: PORT }));
  } else {
    res.writeHead(404);
    res.end(JSON.stringify({ error: 'not found' }));
  }
});

server.on('error', e => {
  if (e.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} already in use — server may already be running.`);
  } else {
    console.error('Server error:', e.message);
  }
  process.exit(1);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`TokenLens server → http://localhost:${PORT}`);
  console.log(`Scanning: ${CLAUDE_DIR}`);
});
