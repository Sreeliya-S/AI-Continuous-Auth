/// <reference types="vite/client" />

interface GlobalInputEvent {
  type: 'keyboard' | 'mouse' | 'click' | 'scroll';
  t?: number;
  keyDown?: boolean;
  keyUp?: boolean;
  kind?: 'char' | 'backspace';
  holdMs?: number;
  move?: boolean;
  x?: number;
  y?: number;
  down?: boolean;
  up?: boolean;
  delta?: number;
}

interface GlobalInputStatus {
  active: boolean;
  source: 'uiohook' | 'powershell' | 'extension' | 'none';
  needsPermission: boolean;
}

interface DesktopAlert {
  level: 'warning' | 'critical' | 'info';
  eyebrow?: string;
  title: string;
  message: string;
  count?: number;
  max?: number;
  duration?: number;
  theme?: 'light' | 'dark';
  force?: boolean;
}

interface ElectronAPI {
  isDesktop: boolean;
  platform: string;
  onGlobalInput: (callback: (input: GlobalInputEvent) => void) => () => void;
  getGlobalInputStatus: () => Promise<GlobalInputStatus>;
  onGlobalInputStatus: (callback: (status: GlobalInputStatus) => void) => () => void;
  openPermissionSettings: () => void;
  showAlert: (payload: DesktopAlert) => void;
  hideAlert: () => void;
  sendTrustStatus: (status: { score: number; risk: string; warnings: number; monitoring: boolean }) => void;
  showVerificationWindow: () => void;
  setVerificationVisible: (visible: boolean) => void;
  onAppMinimized: (callback: () => void) => () => void;
}

interface Window {
  electronAPI?: ElectronAPI;
}
