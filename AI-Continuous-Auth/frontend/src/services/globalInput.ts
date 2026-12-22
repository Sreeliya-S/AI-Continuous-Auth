// Tracks whether the desktop shell is capturing input system-wide.
// When it is, in-page listeners must ignore their own events: the global hook
// already sees keystrokes typed inside the app, and counting both would double
// the measured typing speed.

let status: GlobalInputStatus = { active: false, source: 'none', needsPermission: false };
const listeners = new Set<(s: GlobalInputStatus) => void>();

if (window.electronAPI?.getGlobalInputStatus) {
  window.electronAPI.getGlobalInputStatus().then(update).catch(() => {});
  window.electronAPI.onGlobalInputStatus(update);
}

function update(next: GlobalInputStatus) {
  status = next;
  listeners.forEach((l) => l(status));
}

export function isGlobalCaptureActive(): boolean {
  return status.active;
}

export function getGlobalInputStatus(): GlobalInputStatus {
  return status;
}

export function subscribeGlobalInputStatus(listener: (s: GlobalInputStatus) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
