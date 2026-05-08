// background.js - Claude Usage Tracker service worker
// Uses the session cookie carried by the browser to query claude.ai's internal
// usage endpoint. Response shape (confirmed against current API):
//   { five_hour:       { utilization: <number 0-100>, resets_at: <ISO|null> },
//     seven_day:       { utilization: <number 0-100>, resets_at: <ISO|null> },
//     seven_day_opus:  { utilization: <number 0-100>, resets_at: <ISO|null> },
//     ... }
// Note the fields are `utilization` (not utilization_pct) and `resets_at`.

const ORG_STORAGE_KEY = 'orgInfo';
const ORG_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const USAGE_CACHE_KEY = 'lastUsage';
const USAGE_CACHE_TTL_MS = 30 * 1000; // 30s in-memory cache across renders
const SETTINGS_KEY = 'settings';

const DEFAULT_SETTINGS = {
  refreshSeconds: 60,
  warnThreshold: 70,
  dangerThreshold: 90,
  showOpus: true,
  cryptoAphaPromoDismissed: false,
  position: 'below-composer' // reserved for future
};

// ---------- small storage helpers -------------------------------------------

async function getSettings() {
  const { [SETTINGS_KEY]: s } = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(s || {}) };
}

async function setSettings(partial) {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

async function getCachedOrg() {
  const { [ORG_STORAGE_KEY]: e } = await chrome.storage.local.get(ORG_STORAGE_KEY);
  if (e && e.orgId && (Date.now() - e.timestamp) < ORG_CACHE_TTL_MS) return e;
  return null;
}

async function setCachedOrg(orgId, orgName) {
  await chrome.storage.local.set({
    [ORG_STORAGE_KEY]: { orgId, orgName: orgName || '', timestamp: Date.now() }
  });
}

async function clearOrgCache() {
  await chrome.storage.local.remove(ORG_STORAGE_KEY);
}

// ---------- API ------------------------------------------------------------

async function fetchJson(url) {
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: { 'Accept': 'application/json' }
  });
  if (res.status === 401 || res.status === 403) {
    const err = new Error('NOT_LOGGED_IN');
    err.code = 'NOT_LOGGED_IN';
    throw err;
  }
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.code = 'HTTP_' + res.status;
    throw err;
  }
  return res.json();
}

async function discoverOrgId() {
  const cached = await getCachedOrg();
  if (cached) return cached;

  const orgs = await fetchJson('https://claude.ai/api/organizations');
  if (!Array.isArray(orgs) || orgs.length === 0) {
    const err = new Error('NO_ORGS');
    err.code = 'NO_ORGS';
    throw err;
  }

  // Prefer a personal chat-capable org. Some accounts have multiple orgs; we
  // pick the one with the "chat" capability, falling back to the first.
  const chatOrg = orgs.find(o =>
    Array.isArray(o.capabilities) && o.capabilities.includes('chat')
  ) || orgs[0];

  await setCachedOrg(chatOrg.uuid, chatOrg.name);
  return { orgId: chatOrg.uuid, orgName: chatOrg.name || '' };
}

function normalizeBlock(block) {
  if (!block || typeof block !== 'object') {
    return { pct: null, resetAt: null, available: false };
  }
  // Support both `utilization` (current) and `utilization_pct` (legacy/fallback)
  const raw = block.utilization ?? block.utilization_pct;
  const resetAt = block.resets_at ?? block.reset_at ?? null;
  if (raw == null || Number.isNaN(Number(raw))) {
    return { pct: null, resetAt, available: false };
  }
  return { pct: Number(raw), resetAt, available: true };
}

async function fetchUsageOnce() {
  const org = await discoverOrgId();
  const url = `https://claude.ai/api/organizations/${org.orgId}/usage`;

  let data;
  try {
    data = await fetchJson(url);
  } catch (err) {
    // If the org became stale (e.g. user left a team), bust cache and retry once
    if (err.code && err.code.startsWith('HTTP_')) {
      await clearOrgCache();
      const org2 = await discoverOrgId();
      data = await fetchJson(`https://claude.ai/api/organizations/${org2.orgId}/usage`);
    } else {
      throw err;
    }
  }

  const result = {
    fiveHour: normalizeBlock(data.five_hour),
    sevenDay: normalizeBlock(data.seven_day),
    sevenDayOpus: normalizeBlock(data.seven_day_opus),
    orgName: org.orgName || '',
    fetchedAt: Date.now(),
    raw: null // omit raw to keep cache small; enable for debugging if needed
  };

  // Cache the last good result
  await chrome.storage.local.set({
    [USAGE_CACHE_KEY]: result
  });

  return result;
}

async function getUsage({ forceRefresh = false } = {}) {
  if (!forceRefresh) {
    const { [USAGE_CACHE_KEY]: cached } = await chrome.storage.local.get(USAGE_CACHE_KEY);
    if (cached && (Date.now() - cached.fetchedAt) < USAGE_CACHE_TTL_MS) {
      return cached;
    }
  }
  return fetchUsageOnce();
}

// ---------- messaging ------------------------------------------------------

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'GET_USAGE') {
    getUsage({ forceRefresh: !!msg.forceRefresh })
      .then(data => sendResponse({ ok: true, data }))
      .catch(err => sendResponse({ ok: false, error: err.code || err.message || String(err) }));
    return true;
  }

  if (msg.type === 'GET_SETTINGS') {
    getSettings().then(s => sendResponse({ ok: true, settings: s }));
    return true;
  }

  if (msg.type === 'SET_SETTINGS') {
    setSettings(msg.patch || {}).then(s => {
      sendResponse({ ok: true, settings: s });
      // Tell open tabs to re-read settings
      chrome.tabs.query({ url: 'https://claude.ai/*' }, (tabs) => {
        for (const t of tabs) {
          chrome.tabs.sendMessage(t.id, { type: 'SETTINGS_UPDATED', settings: s }, () => {
            void chrome.runtime.lastError; // swallow "no receiver" errors
          });
        }
      });
    });
    return true;
  }

  if (msg.type === 'CLEAR_ORG_CACHE') {
    clearOrgCache().then(() => sendResponse({ ok: true }));
    return true;
  }
});

// Initialize defaults on install
chrome.runtime.onInstalled.addListener(async () => {
  const s = await getSettings();
  await setSettings(s);
});
