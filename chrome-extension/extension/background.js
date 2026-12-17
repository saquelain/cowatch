// Service worker: opens the side panel from the toolbar button, starts the hidden engine
// page (offscreen document) that runs the call, and does the tab work the engine can't
// (offscreen pages only get chrome.runtime).

const ENGINE_URL = 'engine.html';
let creating = null;

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

async function ensureEngine() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (existing.length) return;
  creating ||= chrome.offscreen
    .createDocument({
      url: ENGINE_URL,
      reasons: ['WEB_RTC', 'USER_MEDIA'],
      justification: 'Keeps your CoWatch video call and Netflix sync running while you watch.',
    })
    .catch((e) => {
      if (!/single offscreen/i.test(e.message)) throw e;
    })
    .finally(() => { creating = null; });
  await creating;
}

async function pingNetflixTabs() {
  const list = await chrome.tabs.query({ url: ['https://www.netflix.com/*'] });
  let unreachable = 0;
  await Promise.all(list.map(async (t) => {
    try { await chrome.tabs.sendMessage(t.id, { type: 'cowatch-ping' }); } catch { unreachable++; }
  }));
  return { tabs: list.length, unreachable };
}

/**
 * Open a Netflix page, in the Netflix tab that's already open if there is one (its page may
 * just not have connected to the engine yet), else in a new tab. With keepPage, an open tab
 * keeps its page and is only reloaded, which connects it.
 */
async function openNetflix(url, keepPage) {
  const open = await chrome.tabs.query({ url: ['https://www.netflix.com/*'] });
  if (!open.length) {
    await chrome.tabs.create({ url });
    return;
  }
  const [focused] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const tab = open.find((t) => t.id === focused?.id)
    || open.find((t) => t.active)
    || open.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
  if (keepPage) {
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.tabs.reload(tab.id);
  } else {
    await chrome.tabs.update(tab.id, { url, active: true });
  }
}

chrome.runtime.onMessage.addListener((m, _sender, reply) => {
  switch (m?.type) {
    case 'cowatch-ensure-engine':
      ensureEngine().then(() => reply({ ok: true }), (e) => reply({ ok: false, error: e.message }));
      return true;
    case 'cowatch-get-settings':
      chrome.storage.local.get('settings').then((r) => reply(r.settings || null));
      return true;
    case 'cowatch-ping-tabs':
      pingNetflixTabs().then(reply, () => reply({ tabs: 0, unreachable: 0 }));
      return true;
    case 'cowatch-open-tab':
      if (typeof m.url === 'string' && m.url.startsWith('https://www.netflix.com/')) openNetflix(m.url, !!m.keepPage).catch(() => {});
      return false;
    default:
      return false;
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) {
    chrome.runtime.sendMessage({ type: 'cowatch-settings', settings: changes.settings.newValue }).catch(() => {});
  }
});
