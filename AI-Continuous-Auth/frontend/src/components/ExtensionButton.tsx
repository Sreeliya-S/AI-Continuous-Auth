import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Download, Puzzle, X } from 'lucide-react';

// Set VITE_EXTENSION_STORE_URL once the extension is published on the Chrome Web Store.
const STORE_URL = import.meta.env.VITE_EXTENSION_STORE_URL as string | undefined;
const ZIP_URL = '/bioauth-extension.zip';

function ExtensionButton() {
  const [open, setOpen] = useState(false);

  // The desktop app already monitors every app; no extension needed there.
  if (window.electronAPI?.isDesktop) return null;

  if (window.electronAPI?.platform === 'browser-extension') {
    return (
      <div
        className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-success-500/10 border border-success-500/20 text-success-400"
        title="The BioAuth extension is monitoring every browser tab"
      >
        <CheckCircle2 className="w-4 h-4" />
        Extension connected
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => (STORE_URL ? window.open(STORE_URL, '_blank', 'noopener') : setOpen(true))}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-600 hover:bg-primary-500 text-white transition-colors"
        title="Monitor every browser tab, not just this one"
      >
        <Puzzle className="w-4 h-4" />
        <span className="hidden sm:inline">Add extension</span>
      </button>

      {/* Rendered on <body>: the header's backdrop blur would otherwise trap this fixed overlay. */}
      {open && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative bg-dark-800 border border-dark-600 shadow-2xl rounded-2xl p-6 w-full max-w-md my-auto animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-500/15 flex items-center justify-center">
                  <Puzzle className="w-5 h-5 text-primary-400" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-white">BioAuth browser extension</h2>
                  <p className="text-xs text-dark-400">Chrome · Edge · Brave</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="text-dark-400 hover:text-white" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-dark-300 mt-4">
              Websites can only see activity in their own tab. The extension lets BioAuth check your typing, mouse,
              clicks and scrolling in <strong className="text-white">every tab</strong> and show warnings wherever you
              are. Only timings are used, never what you type.
            </p>

            <a
              href={ZIP_URL}
              download
              className="mt-5 flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-primary-600 hover:bg-primary-500 text-white text-sm font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              Download extension (.zip)
            </a>

            <ol className="mt-5 space-y-2.5 text-sm text-dark-300">
              {[
                <>Unzip the downloaded file.</>,
                <>
                  Open <code className="px-1.5 py-0.5 rounded bg-dark-700 text-white text-xs">chrome://extensions</code>{' '}
                  and turn on <strong className="text-white">Developer mode</strong> (top right).
                </>,
                <>
                  Click <strong className="text-white">Load unpacked</strong> and choose the unzipped{' '}
                  <code className="px-1.5 py-0.5 rounded bg-dark-700 text-white text-xs">bioauth-extension</code> folder.
                </>,
                <>Reload this page. The button turns into “Extension connected”.</>,
              ].map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex-none w-6 h-6 rounded-full bg-primary-500/15 text-primary-400 text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>

            {window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' && (
              <p className="mt-4 text-xs text-dark-400">
                On this site, also click the extension icon once and choose “Use this site as my BioAuth app”.
              </p>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export default ExtensionButton;
