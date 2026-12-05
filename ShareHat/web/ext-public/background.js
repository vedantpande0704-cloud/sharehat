// ShareHat extension service worker: context menus, notifications, toolbar badge.
// The side panel owns the actual connection; this worker only queues text for it.

const DEFAULT_SETTINGS = {
  serverUrl: 'https://clipboard.e204.store',
  autoCopy: false,
  notifications: true
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS), (stored) => {
    const init = {};
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) if (stored[k] === undefined) init[k] = v;
    if (Object.keys(init).length) chrome.storage.local.set(init);
  });

  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: false }).catch(() => {});

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'sharehat-send-selection', title: 'Send “%s” with ShareHat', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'sharehat-send-link', title: 'Send link with ShareHat', contexts: ['link'] });
    chrome.contextMenus.create({ id: 'sharehat-send-image', title: 'Send image link with ShareHat', contexts: ['image'] });
    chrome.contextMenus.create({ id: 'sharehat-send-page', title: 'Send this page with ShareHat', contexts: ['page'] });
  });
});

function enqueue(text) {
  const clean = (text || '').trim();
  if (!clean) return;
  chrome.storage.local.get(['pendingExtMessages'], (res) => {
    const queue = Array.isArray(res.pendingExtMessages) ? res.pendingExtMessages : [];
    queue.push({ text: clean, ts: Date.now() });
    chrome.storage.local.set({ pendingExtMessages: queue }, () => {
      chrome.runtime.sendMessage({ type: 'SHAREHAT_EXT_QUEUE_UPDATED' }).catch(() => {});
    });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const payload =
    info.menuItemId === 'sharehat-send-selection' ? info.selectionText :
    info.menuItemId === 'sharehat-send-link' ? info.linkUrl :
    info.menuItemId === 'sharehat-send-image' ? info.srcUrl :
    info.pageUrl || tab?.url;
  // Must run synchronously inside the user gesture.
  if (tab?.windowId && chrome.sidePanel?.open) chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
  enqueue(payload);
});

const BADGE = {
  connected: { text: '●', color: '#1F9D55' },
  relayed: { text: '●', color: '#1F9D55' },
  connecting: { text: '…', color: '#3540A0' },
  failed: { text: '!', color: '#C8312B' }
};

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'SHAREHAT_ENQUEUE_TEXT') {
    enqueue(msg.text);
    sendResponse({ ok: true });
  } else if (msg.type === 'SHAREHAT_NOTIFY') {
    chrome.notifications.create({ type: 'basic', iconUrl: 'icons/icon128.png', title: msg.title || 'ShareHat', message: msg.message || 'Something arrived', priority: 1 });
    sendResponse({ ok: true });
  } else if (msg.type === 'SHAREHAT_STATUS_UPDATE') {
    chrome.storage.local.set({ extSessionState: { status: msg.status || 'waiting', roomCode: msg.roomCode || '', expiresAt: msg.expiresAt || null, peerName: msg.peerName || '', updatedAt: Date.now() } });
    const b = BADGE[msg.status];
    chrome.action.setBadgeText({ text: b ? b.text : '' });
    if (b) chrome.action.setBadgeBackgroundColor({ color: b.color });
    sendResponse({ ok: true });
  }
});
