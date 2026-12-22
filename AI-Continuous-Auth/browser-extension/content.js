// Runs in every tab (and frame). Two jobs:
// 1. Capture input *timings* and forward them to the BioAuth dashboard tab.
//    Only key categories (character / backspace), hold times, pointer positions
//    and scroll amounts are sent — never which key was pressed.
// 2. Show BioAuth warning cards on top of whatever site the user is on.
(() => {
  if (window.__bioauthCapture) return;
  window.__bioauthCapture = true;

  let alive = true;
  const send = (msg) => {
    if (!alive) return;
    try {
      chrome.runtime.sendMessage(msg).catch(() => {});
    } catch {
      alive = false; // the extension was reloaded; this old copy goes quiet
    }
  };
  const input = (data) => send({ kind: 'input', input: data });

  // ---- Input capture -------------------------------------------------------
  const opts = { capture: true, passive: true };
  const pressedAt = new Map();
  let lastMove = 0;

  // When the event happened, not when this handler ran: busy pages deliver
  // input in late bursts, which squeezes timings. Kept on the Date.now() clock.
  const evTime = (e) => Date.now() - (performance.now() - e.timeStamp);

  const keyKind = (e) => (e.key === 'Backspace' ? 'backspace' : e.key && e.key.length === 1 ? 'char' : null);

  window.addEventListener('keydown', (e) => {
    if (!e.isTrusted || e.repeat) return;
    const id = e.code || e.key;
    if (pressedAt.has(id)) return;
    pressedAt.set(id, evTime(e));
    if (e.metaKey || e.ctrlKey) return; // shortcuts are not typing rhythm
    const kind = keyKind(e);
    if (kind) input({ type: 'keyboard', keyDown: true, kind, t: evTime(e) });
  }, opts);

  window.addEventListener('keyup', (e) => {
    if (!e.isTrusted) return;
    const id = e.code || e.key;
    const down = pressedAt.get(id);
    pressedAt.delete(id);
    if (down === undefined || e.metaKey || e.ctrlKey || !keyKind(e)) return;
    const t = evTime(e);
    input({ type: 'keyboard', keyUp: true, holdMs: Math.max(0, t - down), t });
  }, opts);

  window.addEventListener('blur', () => pressedAt.clear());

  window.addEventListener('mousemove', (e) => {
    if (!e.isTrusted) return;
    const t = evTime(e);
    if (t - lastMove < 30) return; // ~33 samples/s is plenty for speed/curvature
    lastMove = t;
    // Screen coordinates, so movement stays continuous across tabs and frames.
    input({ type: 'mouse', move: true, x: e.screenX, y: e.screenY, t });
  }, opts);

  window.addEventListener('mousedown', (e) => {
    if (e.isTrusted && e.button === 0) input({ type: 'click', down: true, t: evTime(e) });
  }, opts);
  window.addEventListener('mouseup', (e) => {
    if (e.isTrusted && e.button === 0) input({ type: 'click', up: true, t: evTime(e) });
  }, opts);

  window.addEventListener('wheel', (e) => {
    if (!e.isTrusted) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 800 : 1;
    const delta = Math.abs(e.deltaY || e.deltaX) * unit;
    if (delta > 0) input({ type: 'scroll', move: true, delta, t: evTime(e) });
  }, opts);

  // ---- Warning cards (top frame only) -------------------------------------
  if (window.top !== window) return;

  const ICONS = {
    warning: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    critical: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    info: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  };

  const STYLE = `
    :host { all: initial; }
    .wrap { position: fixed; top: 16px; right: 16px; width: 360px; z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif;
      -webkit-font-smoothing: antialiased; }
    .card { --bg: rgba(15,23,42,.94); --fg: #f1f5f9; --muted: #94a3b8; --track: rgba(148,163,184,.18);
      --border: rgba(148,163,184,.18); --btn: rgba(148,163,184,.14); --btn-hover: rgba(148,163,184,.24);
      position: relative; box-sizing: border-box; background: var(--bg); color: var(--fg);
      border: 1px solid var(--border); border-radius: 16px; padding: 16px 16px 14px;
      box-shadow: 0 12px 32px rgba(2,6,23,.35); backdrop-filter: blur(20px); overflow: hidden;
      transform: translateX(120%); opacity: 0;
      transition: transform .35s cubic-bezier(.2,.9,.3,1.1), opacity .25s ease; }
    .card.light { --bg: rgba(255,255,255,.97); --fg: #0f172a; --muted: #475569; --track: rgba(100,116,139,.18);
      --border: rgba(15,23,42,.10); --btn: rgba(15,23,42,.06); --btn-hover: rgba(15,23,42,.12); }
    .card.warning { --accent: #f59e0b; --soft: rgba(245,158,11,.16); }
    .card.critical { --accent: #ef4444; --soft: rgba(239,68,68,.16); }
    .card.info { --accent: #3b82f6; --soft: rgba(59,130,246,.16); }
    .card.in { transform: translateX(0); opacity: 1; }
    .card::before { content: ''; position: absolute; inset: 0 auto 0 0; width: 4px; background: var(--accent); }
    .row { display: flex; gap: 12px; align-items: flex-start; }
    .icon { flex: none; width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center;
      background: var(--soft); color: var(--accent); }
    .critical .icon { animation: pulse 1.2s ease-in-out infinite; }
    @keyframes pulse { 50% { box-shadow: 0 0 0 6px var(--soft); } }
    .content { flex: 1; min-width: 0; }
    .eyebrow { font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--accent); }
    .title { font-size: 14px; font-weight: 650; margin-top: 2px; }
    .message { font-size: 12.5px; line-height: 1.45; color: var(--muted); margin-top: 4px; }
    .pips { display: flex; gap: 4px; margin-top: 10px; }
    .pip { height: 4px; flex: 1; border-radius: 2px; background: var(--track); }
    .pip.on { background: var(--accent); }
    .actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 12px; }
    button { font: inherit; font-size: 12px; font-weight: 600; border: 0; border-radius: 8px; padding: 6px 12px;
      cursor: pointer; background: var(--btn); color: var(--fg); }
    button:hover { background: var(--btn-hover); }
    button.primary { background: var(--accent); color: #fff; }
    .timer { position: absolute; left: 0; bottom: 0; height: 2px; width: 100%; background: var(--accent); opacity: .6; }
  `;

  let host = null;
  let hideTimer = null;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function hideAlert() {
    clearTimeout(hideTimer);
    if (!host) return;
    const old = host;
    host = null;
    const card = old.shadowRoot && old.shadowRoot.querySelector('.card');
    if (card) card.classList.remove('in');
    setTimeout(() => old.remove(), 250);
  }

  function showAlert(data) {
    if (host) host.remove();
    clearTimeout(hideTimer);
    const level = ICONS[data.level] ? data.level : 'warning';

    host = el('div');
    host.setAttribute('data-bioauth-alert', '');
    const root = host.attachShadow({ mode: 'open' });
    const style = el('style');
    style.textContent = STYLE;
    const wrap = el('div', 'wrap');
    const card = el('div', `card ${level}${data.theme === 'light' ? ' light' : ''}`);
    card.setAttribute('role', 'alert');

    const row = el('div', 'row');
    const icon = el('div', 'icon');
    icon.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[level]}</svg>`;
    const content = el('div', 'content');
    content.append(
      el('div', 'eyebrow', data.eyebrow || 'BioAuth AI'),
      el('div', 'title', data.title || ''),
      el('div', 'message', data.message || ''),
    );
    if (data.max) {
      const pips = el('div', 'pips');
      for (let i = 0; i < data.max; i++) pips.append(el('div', i < (data.count || 0) ? 'pip on' : 'pip'));
      content.append(pips);
    }
    row.append(icon, content);

    const actions = el('div', 'actions');
    const dismiss = el('button', '', 'Dismiss');
    const open = el('button', 'primary', level === 'critical' ? 'Verify now' : 'Open BioAuth');
    dismiss.onclick = hideAlert;
    open.onclick = () => {
      hideAlert();
      send({ kind: 'focus-app' });
    };
    actions.append(dismiss, open);
    card.append(row, actions);

    const duration = data.duration ?? (level === 'critical' ? 0 : 7000);
    if (duration) {
      const timer = el('div', 'timer');
      card.append(timer);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        timer.style.transition = `width ${duration}ms linear`;
        timer.style.width = '0%';
      }));
      hideTimer = setTimeout(hideAlert, duration);
    }

    wrap.append(card);
    root.append(style, wrap);
    (document.body || document.documentElement).append(host);
    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('in')));
  }

  try {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg.kind === 'show-alert') showAlert(msg.payload || {});
      else if (msg.kind === 'hide-alert') hideAlert();
    });
  } catch {
    alive = false;
  }
})();
