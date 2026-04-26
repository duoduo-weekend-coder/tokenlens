const PROVIDER_IDS = ['openai', 'anthropic', 'gemini', 'kimi'];

function loadKeys() {
  return new Promise((resolve) => {
    chrome.storage.local.get(PROVIDER_IDS.map(id => `key_${id}`), resolve);
  });
}

function saveKeys(data) {
  return new Promise((resolve) => {
    chrome.storage.local.set(data, resolve);
  });
}

async function init() {
  const stored = await loadKeys();

  PROVIDER_IDS.forEach(id => {
    const input = document.getElementById(`key_${id}`);
    if (input && stored[`key_${id}`]) {
      input.value = stored[`key_${id}`];
    }
  });

  document.querySelectorAll('.toggle-vis').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const input = document.getElementById(targetId);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  });

  const form = document.getElementById('settings-form');
  const statusEl = document.getElementById('save-status');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {};
    PROVIDER_IDS.forEach(id => {
      const val = document.getElementById(`key_${id}`)?.value?.trim() || '';
      data[`key_${id}`] = val;
    });

    try {
      await saveKeys(data);
      statusEl.textContent = 'Saved';
      statusEl.className = 'save-status success';
    } catch {
      statusEl.textContent = 'Failed to save';
      statusEl.className = 'save-status error';
    }

    setTimeout(() => {
      statusEl.textContent = '';
      statusEl.className = 'save-status';
    }, 2500);
  });
}

init();
