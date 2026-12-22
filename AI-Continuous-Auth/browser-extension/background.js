// BioAuth AI extension service worker.
// Routes input timings from every tab to the BioAuth dashboard tab, shows the
// dashboard's warnings on whichever tab the user is looking at, and brings the
// dashboard forward when identity verification is required.

// Local development servers trusted without asking (must match manifest.json).
// Any other site (including the deployed app) is trusted only after the user
// approves it in the popup, so random local tools can't receive input timings.
const LOCAL_ORIGINS = ['3000', '3001', '5173'].flatMap((port) => [
  `http://localhost:${port}`,
  `http://127.0.0.1:${port}`,
]);
const CUSTOM_SCRIPT_ID = 'bioauth-bridge-custom';

// appTabs: dashboard tabs, most recent last. Input goes only to the most recent
// one so two open dashboards never double-count or double-warn.
let state = { appTabs: [], trust: null, alertTab: null };
// Last activity seen, for the popup's "receiving activity" readout (memory only).
let activity = { host: null, at: 0, keys: 0, pointer: 0 };
const ready = chrome.storage.session.get('state').then((r) => {
  if (r.state) state = { ...state, ...r.state };
});
const save = () => chrome.storage.session.set({ state });

const originPattern = (url) => `${new URL(url).origin}/*`;

async function customMatches() {
  const { customMatches = [] } = await chrome.storage.local.get('customMatches');
  return customMatches;
}

async function isAppUrl(url) {
  if (!url || !/^https?:/.test(url)) return false;
  if (LOCAL_ORIGINS.includes(new URL(url).origin)) return true;
  return (await customMatches()).includes(originPattern(url));
}

// Sites the user approved get the bridge script injected at page start.
async function syncBridgeScripts() {
  const matches = await customMatches();
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [CUSTOM_SCRIPT_ID] });
  if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [CUSTOM_SCRIPT_ID] });
  if (matches.length) {
    await chrome.scripting.registerContentScripts([
      { id: CUSTOM_SCRIPT_ID, matches, js: ['bridge.js'], runAt: 'document_start' },
    ]);
  }
}

function currentAppTab() {
  return state.appTabs.length ? state.appTabs[state.appTabs.length - 1] : null;
}

// Only one dashboard receives relayed input. Tell every dashboard tab whether it
// is that receiver, so the others switch their own in-page listeners back on.
function announceReceiver() {
  const receiver = currentAppTab();
  for (const tabId of state.appTabs) {
    chrome.tabs
      .sendMessage(tabId, { kind: 'receiver-status', active: tabId === receiver }, { frameId: 0 })
      .catch(() => {});
  }
}

async function makeReceiver(tabId) {
  state.appTabs = [...state.appTabs.filter((id) => id !== tabId), tabId];
  await save();
  announceReceiver();
}

async function removeAppTab(tabId) {
  if (!state.appTabs.includes(tabId)) return;
  state.appTabs = state.appTabs.filter((id) => id !== tabId);
  announceReceiver();
  if (!state.appTabs.length) {
    state.trust = null;
    updateBadge();
  }
  await save();
}

function updateBadge() {
  const t = state.trust;
  if (!t || !t.monitoring || !state.appTabs.length) {
    chrome.action.setBadgeText({ text: '' });
    chrome.action.setTitle({ title: state.appTabs.length ? 'BioAuth AI · monitoring' : 'BioAuth AI · open your dashboard to start' });
    return;
  }
  const risky = t.risk === 'HIGH' || t.risk === 'CRITICAL' || t.warnings >= 2;
  const color = risky ? '#ef4444' : t.warnings > 0 || t.risk === 'MEDIUM' ? '#f59e0b' : '#22c55e';
  chrome.action.setBadgeText({ text: String(Math.round(t.score)) });
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
  chrome.action.setTitle({
    title: `BioAuth AI · trust ${Math.round(t.score)}% · ${t.warnings} warning${t.warnings === 1 ? '' : 's'}`,
  });
}

async function focusApp() {
  const tabId = currentAppTab();
  if (tabId !== null) {
    try {
      const tab = await chrome.tabs.update(tabId, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true, drawAttention: true });
      return;
    } catch {
      await removeAppTab(tabId);
    }
  }
  const { lastAppOrigin } = await chrome.storage.local.get('lastAppOrigin');
  if (lastAppOrigin) await chrome.tabs.create({ url: `${lastAppOrigin}/dashboard` });
}

function notify(payload) {
  chrome.notifications.create('bioauth-alert', {
    type: 'basic',
    iconUrl: 'icons/128.png',
    title: payload.title || 'BioAuth AI',
    message: payload.message || '',
    priority: payload.level === 'critical' ? 2 : 1,
    requireInteraction: payload.level === 'critical',
  });
}

async function showAlert(payload) {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const win = tab ? await chrome.windows.get(tab.windowId).catch(() => null) : null;
  const browserFocused = !!win?.focused;

  // The dashboard shows its own toast when the user is looking at it.
  if (tab && browserFocused && state.appTabs.includes(tab.id) && !payload.force) return;

  // Always put the card on the tab the user is on, even if the OS reports the
  // browser window as unfocused (it is then waiting when they look back).
  let shown = false;
  if (tab && !state.appTabs.includes(tab.id)) {
    try {
      await chrome.tabs.sendMessage(tab.id, { kind: 'show-alert', payload }, { frameId: 0 });
      state.alertTab = tab.id;
      await save();
      shown = true;
    } catch {
      // Pages like chrome:// or the Web Store can't host the card.
    }
  }
  if (!shown || !browserFocused) notify(payload);
}

async function deliverInput(input) {
  const tabId = currentAppTab();
  if (tabId === null) return;
  try {
    await chrome.tabs.sendMessage(tabId, { kind: 'deliver-input', input }, { frameId: 0 });
  } catch {
    await removeAppTab(tabId);
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    await ready;
    switch (msg.kind) {
      case 'input': {
        let host = '';
        try { host = new URL(sender.tab?.url || sender.url).hostname; } catch {}
        if (host !== activity.host) activity = { host, at: 0, keys: 0, pointer: 0 };
        activity.at = Date.now();
        if (msg.input.type === 'keyboard') activity.keys++;
        else activity.pointer++;
        await deliverInput(msg.input);
        break;
      }
      case 'register-app': {
        const tabId = sender.tab?.id;
        if (tabId === undefined || !(await isAppUrl(sender.url))) break;
        await makeReceiver(tabId);
        await chrome.storage.local.set({ lastAppOrigin: new URL(sender.url).origin });
        updateBadge();
        break;
      }
      case 'show-alert':
        if (sender.tab?.id === currentAppTab()) await showAlert(msg.payload || {});
        break;
      case 'hide-alert':
        if (state.alertTab !== null) {
          chrome.tabs.sendMessage(state.alertTab, { kind: 'hide-alert' }, { frameId: 0 }).catch(() => {});
        }
        chrome.notifications.clear('bioauth-alert');
        break;
      case 'trust-status':
        if (sender.tab?.id === currentAppTab()) {
          state.trust = msg.payload;
          await save();
          updateBadge();
        }
        break;
      case 'show-verification':
      case 'focus-app':
        await focusApp();
        break;
      case 'get-state': {
        const { lastAppOrigin = null } = await chrome.storage.local.get('lastAppOrigin');
        const tabId = currentAppTab();
        let appUrl = null;
        if (tabId !== null) appUrl = (await chrome.tabs.get(tabId).catch(() => null))?.url ?? null;
        const tab = msg.tabId !== undefined ? await chrome.tabs.get(msg.tabId).catch(() => null) : null;
        const tabUrl = tab?.url ?? null;
        const custom = await customMatches();
        sendResponse({
          connected: tabId !== null && appUrl !== null,
          appUrl,
          lastAppOrigin,
          trust: state.trust,
          activity,
          tabUrl,
          tabIsApp: await isAppUrl(tabUrl),
          tabIsCustom: !!tabUrl && /^https?:/.test(tabUrl) && custom.includes(originPattern(tabUrl)),
        });
        return;
      }
      case 'allow-site': {
        const pattern = originPattern(msg.url);
        const custom = await customMatches();
        if (!custom.includes(pattern)) await chrome.storage.local.set({ customMatches: [...custom, pattern] });
        await syncBridgeScripts();
        await chrome.tabs.reload(msg.tabId);
        sendResponse({ ok: true });
        return;
      }
      case 'remove-site': {
        const pattern = originPattern(msg.url);
        await chrome.storage.local.set({ customMatches: (await customMatches()).filter((m) => m !== pattern) });
        await syncBridgeScripts();
        await removeAppTab(msg.tabId);
        await chrome.tabs.reload(msg.tabId);
        sendResponse({ ok: true });
        return;
      }
    }
    sendResponse({});
  })();
  return true;
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  await ready;
  await removeAppTab(tabId);
  if (state.alertTab === tabId) state.alertTab = null;
});

chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (!info.url) return;
  await ready;
  if (state.appTabs.includes(tabId) && !(await isAppUrl(info.url))) await removeAppTab(tabId);
});

// Switching to an older dashboard tab makes it the one that monitors.
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  await ready;
  if (state.appTabs.includes(tabId) && tabId !== currentAppTab()) await makeReceiver(tabId);
});

chrome.notifications.onClicked.addListener(() => focusApp());

// Start capturing in tabs that were already open, and reload open BioAuth tabs
// so they connect to the extension straight away.
chrome.runtime.onInstalled.addListener(async () => {
  await syncBridgeScripts();
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
  for (const tab of tabs) {
    if (await isAppUrl(tab.url)) {
      chrome.tabs.reload(tab.id).catch(() => {});
    } else {
      chrome.scripting
        .executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['content.js'] })
        .catch(() => {});
    }
  }
});

chrome.runtime.onStartup.addListener(syncBridgeScripts);
