// When the BioAuth browser extension is installed, it captures input timings in
// every browser tab and relays them to this page. This module exposes that
// relay through the same `window.electronAPI` interface the desktop app uses,
// so monitoring, warnings and verification work identically in both.
//
// Must be imported before anything that reads `window.electronAPI`.

const EXT = 'bioauth-ext';
const APP = 'bioauth-app';

function installExtensionBridge() {
  if (window.electronAPI) return; // desktop app: system-wide capture already present
  if (!document.documentElement.hasAttribute('data-bioauth-extension')) return;

  const origin = window.location.origin;
  const inputListeners = new Set<(input: GlobalInputEvent) => void>();
  const statusListeners = new Set<(s: GlobalInputStatus) => void>();
  // Active while this tab is the dashboard the extension relays input to. With
  // several dashboard tabs open, the others fall back to their own in-page listeners.
  let status: GlobalInputStatus = { active: true, source: 'extension', needsPermission: false };
  const post = (type: string, payload?: unknown) => window.postMessage({ source: APP, type, payload }, origin);

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== origin) return;
    const data = e.data;
    if (!data || data.source !== EXT) return;
    if (data.type === 'input') {
      inputListeners.forEach((l) => l(data.input as GlobalInputEvent));
    } else if (data.type === 'status' && Boolean(data.active) !== status.active) {
      status = { ...status, active: Boolean(data.active) };
      statusListeners.forEach((l) => l(status));
    }
  });

  window.electronAPI = {
    isDesktop: false,
    platform: 'browser-extension',
    onGlobalInput: (callback) => {
      inputListeners.add(callback);
      return () => inputListeners.delete(callback);
    },
    getGlobalInputStatus: () => Promise.resolve(status),
    onGlobalInputStatus: (callback) => {
      statusListeners.add(callback);
      return () => statusListeners.delete(callback);
    },
    openPermissionSettings: () => {},
    showAlert: (payload) => post('show-alert', payload),
    hideAlert: () => post('hide-alert'),
    sendTrustStatus: (s) => post('trust-status', s),
    showVerificationWindow: () => post('show-verification'),
    setVerificationVisible: () => {},
    // Leaving the tab is the browser's equivalent of minimising the desktop window.
    onAppMinimized: (callback) => {
      const listener = () => {
        if (document.visibilityState === 'hidden') callback();
      };
      document.addEventListener('visibilitychange', listener);
      return () => document.removeEventListener('visibilitychange', listener);
    },
  };
}

installExtensionBridge();

export {};
