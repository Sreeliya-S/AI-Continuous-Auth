const $ = (id) => document.getElementById(id);

async function render() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const s = await chrome.runtime.sendMessage({ kind: 'get-state', tabId: tab?.id });

  const t = s.trust;
  if (s.connected) {
    const risky = t && (t.risk === 'HIGH' || t.risk === 'CRITICAL' || t.warnings >= 2);
    $('dot').className = 'dot ' + (risky ? 'bad' : t && t.warnings > 0 ? 'warn' : 'on');
    $('status').textContent = t && t.monitoring ? 'Monitoring all tabs' : 'Connected · waiting for activity';
    $('appUrl').textContent = s.appUrl;
    $('open').textContent = 'Go to dashboard';
  } else {
    $('dot').className = 'dot';
    $('status').textContent = 'Not connected';
    $('appUrl').textContent = s.lastAppOrigin
      ? 'Open your BioAuth dashboard and sign in to start monitoring.'
      : 'Open your BioAuth site and sign in. For a deployed site, use "Use this site" below.';
    $('open').hidden = !s.lastAppOrigin;
  }

  // Live check that typing and pointer activity is actually being captured.
  const a = s.activity;
  if (s.connected) {
    if (a && a.at && Date.now() - a.at < 60000) {
      const ago = Math.max(0, Math.round((Date.now() - a.at) / 1000));
      $('activity').textContent = `Receiving activity from ${a.host || 'this page'} · ${a.keys} keys, ${a.pointer} pointer events · ${ago}s ago`;
    } else {
      $('activity').textContent = 'No activity received yet — click into a text box on any web page and type.';
    }
  }

  if (t && t.monitoring && s.connected) {
    $('stats').hidden = false;
    $('score').textContent = `${Math.round(t.score)}%`;
    $('risk').textContent = t.risk;
    $('warnings').textContent = `${t.warnings}/3`;
  }

  // Offer to connect the current site (e.g. the deployed BioAuth app).
  const web = s.tabUrl && /^https?:/.test(s.tabUrl);
  if (web && (!s.tabIsApp || s.tabIsCustom)) {
    const origin = new URL(s.tabUrl).origin;
    $('siteCard').hidden = false;
    $('siteUrl').textContent = origin;
    if (s.tabIsCustom) {
      $('siteTitle').textContent = 'This site is your BioAuth app';
      $('siteBtn').textContent = 'Disconnect this site';
      $('siteBtn').className = 'ghost';
      $('siteBtn').onclick = async () => {
        await chrome.runtime.sendMessage({ kind: 'remove-site', url: s.tabUrl, tabId: tab.id });
        window.close();
      };
    } else {
      $('siteTitle').textContent = 'Is this your BioAuth site?';
      $('siteBtn').textContent = 'Use this site as my BioAuth app';
      $('siteBtn').onclick = async () => {
        await chrome.runtime.sendMessage({ kind: 'allow-site', url: s.tabUrl, tabId: tab.id });
        window.close();
      };
    }
  }
}

$('open').onclick = async () => {
  await chrome.runtime.sendMessage({ kind: 'focus-app' });
  window.close();
};

render();
