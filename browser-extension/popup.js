const statusEl = document.getElementById("ws-status");
const toggleBtn = document.getElementById("toggle-pause");
const excludeBtn = document.getElementById("exclude-site");

try {
  chrome.runtime.sendMessage({ type: "CHECK_WS_STATUS" }, (res) => {
    if (chrome.runtime.lastError || !res?.connected) {
      statusEl.textContent = "Disconnected";
      statusEl.className = "off";
      return;
    }
    statusEl.textContent = res.port ? `Connected (:${res.port})` : "Connected";
    statusEl.className = "ok";
  });
} catch {
  statusEl.textContent = "Disconnected";
  statusEl.className = "off";
}

chrome.storage.local.get({ paused: false }, (cfg) => {
  if (chrome.runtime.lastError) return;
  toggleBtn.textContent = cfg.paused ? "Resume Interception" : "Pause Interception";
});

toggleBtn.addEventListener("click", async () => {
  try {
    const cfg = await chrome.storage.local.get({ paused: false });
    const next = !cfg.paused;
    await chrome.storage.local.set({ paused: next });
    toggleBtn.textContent = next ? "Resume Interception" : "Pause Interception";
  } catch {
    // ignore storage errors
  }
});

excludeBtn.addEventListener("click", async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) return;
    const host = new URL(tab.url).hostname;
    const cfg = await chrome.storage.local.get({ excludedDomains: [] });
    if (!cfg.excludedDomains.includes(host)) {
      cfg.excludedDomains.push(host);
      await chrome.storage.local.set({ excludedDomains: cfg.excludedDomains });
    }
    excludeBtn.textContent = `Excluded: ${host}`;
  } catch {
    // ignore non-URL tabs
  }
});
