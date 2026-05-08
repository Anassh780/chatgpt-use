// popup.js

const defaultSettings = {
  refreshSeconds: 60,
  warnThreshold: 70,
  dangerThreshold: 90,
  showOpus: true
};
let settings = { ...defaultSettings };

function fmtReset(iso) {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (!t || isNaN(t)) return '';
  const diffMs = t - Date.now();
  if (diffMs <= 0) return 'resetting soon';
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) return `resets in ${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rm = mins % 60;
  if (hrs < 24) return rm ? `resets in ${hrs}h ${rm}m` : `resets in ${hrs}h`;
  const days = Math.floor(hrs / 24);
  const rh = hrs % 24;
  return rh ? `resets in ${days}d ${rh}h` : `resets in ${days}d`;
}

function levelForPct(pct) {
  if (pct == null) return 'unknown';
  if (pct >= settings.dangerThreshold) return 'danger';
  if (pct >= settings.warnThreshold) return 'warn';
  return 'ok';
}

function updateRow(key, info) {
  const row = document.querySelector(`.row[data-key="${key}"]`);
  if (!row) return;

  const pct = info && info.available ? Math.max(0, Math.min(100, info.pct)) : null;
  const fill = row.querySelector('.fill');
  const pctEl = row.querySelector('.pct');
  const resetEl = row.querySelector('.reset');
  const sep = row.querySelector('.sep');

  if (pct == null) {
    fill.style.width = '0%';
    row.setAttribute('data-level', 'unknown');
    pctEl.textContent = '—';
    resetEl.textContent = '';
    sep.style.display = 'none';
    return;
  }
  const display = pct < 1 && pct > 0 ? '<1' : Math.round(pct);
  fill.style.width = (pct < 1 ? 2 : pct) + '%';
  row.setAttribute('data-level', levelForPct(pct));
  pctEl.textContent = display + '%';
  const resetText = fmtReset(info.resetAt);
  resetEl.textContent = resetText;
  sep.style.display = resetText ? '' : 'none';
}

function setStatus(msg, kind = 'info') {
  const el = document.getElementById('status');
  el.textContent = msg || '';
  el.setAttribute('data-kind', kind);
}

function errorMessage(code) {
  switch (code) {
    case 'NOT_LOGGED_IN': return 'Not logged in. Open claude.ai and sign in.';
    case 'NO_ORGS': return 'No organization found on this account.';
    default:
      if (code && code.startsWith('HTTP_')) return `Claude API returned ${code.slice(5)}.`;
      return code || 'Failed to fetch usage.';
  }
}

function sendMessage(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (resp) => {
      if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
      else resolve(resp || { ok: false, error: 'No response' });
    });
  });
}

function renderUsage(data) {
  updateRow('fiveHour', data.fiveHour);
  updateRow('sevenDay', data.sevenDay);
  updateRow('sevenDayOpus', data.sevenDayOpus);

  const opusRow = document.querySelector('.row[data-key="sevenDayOpus"]');
  if (opusRow) opusRow.style.display = settings.showOpus ? '' : 'none';

  const orgEl = document.getElementById('org');
  if (data.orgName && data.orgName.trim()) {
    orgEl.textContent = data.orgName;
    orgEl.title = data.orgName;
  } else {
    orgEl.textContent = '';
  }

  const t = new Date(data.fetchedAt);
  const hh = String(t.getHours()).padStart(2, '0');
  const mm = String(t.getMinutes()).padStart(2, '0');
  setStatus(`Updated ${hh}:${mm}`, 'info');
}

async function refresh(force = false) {
  setStatus(force ? 'Refreshing…' : 'Loading…', 'info');
  const resp = await sendMessage({ type: 'GET_USAGE', forceRefresh: force });
  if (resp.ok) renderUsage(resp.data);
  else setStatus(errorMessage(resp.error), 'error');
}

async function loadSettings() {
  const resp = await sendMessage({ type: 'GET_SETTINGS' });
  if (resp.ok && resp.settings) settings = { ...settings, ...resp.settings };
}

document.getElementById('refreshBtn').addEventListener('click', (e) => {
  e.currentTarget.classList.add('spinning');
  refresh(true).finally(() => {
    setTimeout(() => e.currentTarget.classList.remove('spinning'), 400);
  });
});

document.getElementById('settingsBtn').addEventListener('click', () => {
  chrome.runtime.openOptionsPage?.();
  window.close();
});

(async () => {
  await loadSettings();
  await refresh(false);
})();
