// options.js

const defaultSettings = {
  refreshSeconds: 60,
  warnThreshold: 70,
  dangerThreshold: 90,
  showOpus: true,
  cryptoAphaPromoDismissed: false
};

const $ = (id) => document.getElementById(id);

function sendMessage(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (resp) => {
      if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
      else resolve(resp || { ok: false, error: 'No response' });
    });
  });
}

async function loadSettings() {
  const resp = await sendMessage({ type: 'GET_SETTINGS' });
  const s = (resp.ok && resp.settings) ? resp.settings : defaultSettings;
  $('refreshSeconds').value = s.refreshSeconds;
  $('warnThreshold').value = s.warnThreshold;
  $('dangerThreshold').value = s.dangerThreshold;
  $('showOpus').checked = !!s.showOpus;
}

function showSaved() {
  const el = $('saved');
  el.classList.add('show');
  clearTimeout(showSaved._t);
  showSaved._t = setTimeout(() => el.classList.remove('show'), 1100);
}

let saveTimer = null;
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const refreshSeconds = Math.max(10, Math.min(600, Number($('refreshSeconds').value) || 60));
    const warnThreshold = Math.max(0, Math.min(100, Number($('warnThreshold').value) || 70));
    const dangerThreshold = Math.max(0, Math.min(100, Number($('dangerThreshold').value) || 90));
    const showOpus = $('showOpus').checked;

    // Keep danger >= warn
    const dangerAdj = Math.max(warnThreshold, dangerThreshold);

    // Reflect clamped values back to UI
    $('refreshSeconds').value = refreshSeconds;
    $('warnThreshold').value = warnThreshold;
    $('dangerThreshold').value = dangerAdj;

    await sendMessage({
      type: 'SET_SETTINGS',
      patch: { refreshSeconds, warnThreshold, dangerThreshold: dangerAdj, showOpus }
    });
    showSaved();
  }, 350);
}

['refreshSeconds', 'warnThreshold', 'dangerThreshold'].forEach(id => {
  $(id).addEventListener('input', scheduleSave);
  $(id).addEventListener('change', scheduleSave);
});
$('showOpus').addEventListener('change', scheduleSave);

$('clearOrgBtn').addEventListener('click', async () => {
  const btn = $('clearOrgBtn');
  btn.disabled = true;
  const status = $('clearStatus');
  status.textContent = '';
  const resp = await sendMessage({ type: 'CLEAR_ORG_CACHE' });
  status.textContent = resp.ok ? 'Cleared. Next fetch will re-detect.' : 'Failed.';
  setTimeout(() => { status.textContent = ''; btn.disabled = false; }, 2500);
});

loadSettings();
