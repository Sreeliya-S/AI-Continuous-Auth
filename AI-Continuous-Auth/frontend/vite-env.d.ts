/// <reference types="vite/client" />

interface ElectronAPI {
  isDesktop: boolean;
  onGlobalInput: (callback: (input: { type: 'keyboard' | 'mouse'; keyDown?: boolean; move?: boolean }) => void) => () => void;
  showVerificationWindow: () => void;
  setVerificationVisible: (visible: boolean) => void;
  onAppMinimized: (callback: () => void) => () => void;
}

interface Window {
  electronAPI?: ElectronAPI;
}
