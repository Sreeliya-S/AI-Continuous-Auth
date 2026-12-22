// Runs only on the BioAuth web app (local dev ports, or a site the user
// approved in the popup). It tells the app the extension is present and relays messages:
//   extension -> app : input timings captured in every tab
//   app -> extension : warning cards, trust score, "show verification"
(() => {
  if (window.top !== window || window.__bioauthBridge) return;
  window.__bioauthBridge = true;

  // Read synchronously by the app before it renders (see services/extensionBridge.ts).
  document.documentElement.setAttribute('data-bioauth-extension', '1');

  const origin = window.location.origin;
  const toPage = (msg) => window.postMessage({ source: 'bioauth-ext', ...msg }, origin);
  const toExtension = (msg) => {
    try {
      chrome.runtime.sendMessage(msg).catch(() => {});
    } catch {
      /* extension reloaded */
    }
  };

  toExtension({ kind: 'register-app' });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.kind === 'deliver-input') toPage({ type: 'input', input: msg.input });
    else if (msg.kind === 'receiver-status') toPage({ type: 'status', active: msg.active });
  });

  const FROM_APP = new Set(['show-alert', 'hide-alert', 'trust-status', 'show-verification']);
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== origin) return;
    const data = e.data;
    if (!data || data.source !== 'bioauth-app' || !FROM_APP.has(data.type)) return;
    toExtension({ kind: data.type, payload: data.payload });
  });
})();
