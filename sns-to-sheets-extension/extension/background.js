// スプレッドシート（Apps Script Web アプリ）への送信を担当するサービスワーカー

async function getSettings() {
  const { gasUrl = '', token = '' } = await chrome.storage.sync.get(['gasUrl', 'token']);
  return { gasUrl, token };
}

async function saveToSheet(post) {
  const { gasUrl, token } = await getSettings();
  if (!gasUrl) {
    chrome.runtime.openOptionsPage();
    return { ok: false, error: '設定画面で Apps Script の URL を登録してください' };
  }

  try {
    const res = await fetch(gasUrl, {
      method: 'POST',
      // text/plain にすると Apps Script 側で問題なく受け取れる
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...post, token }),
      redirect: 'follow',
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { ok: false, error: `想定外のレスポンスです (HTTP ${res.status})。URL とデプロイ設定を確認してください` };
    }
  } catch (err) {
    return { ok: false, error: `通信エラー: ${err.message}` };
  }
}

// コンテンツスクリプトからの保存リクエスト
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'SAVE_POST') {
    saveToSheet(msg.post).then(sendResponse);
    return true; // 非同期で応答する
  }
  if (msg?.type === 'TEST_CONNECTION') {
    saveToSheet({
      platform: 'テスト',
      author: 'SNS to Sheets',
      text: '接続テストです。この行は削除して構いません。',
      url: '',
    }).then(sendResponse);
    return true;
  }
});

// アイコンクリックで設定画面を開く
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

// 対応していない SNS（Threads・Instagram・Facebook など）用の右クリックメニュー
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'save-selection',
    title: '選択したテキストをスプレッドシートに保存',
    contexts: ['selection'],
  });
  chrome.contextMenus.create({
    id: 'save-link',
    title: 'このリンクをスプレッドシートに保存',
    contexts: ['link'],
  });
  chrome.contextMenus.create({
    id: 'save-page',
    title: 'このページをスプレッドシートに保存',
    contexts: ['page'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const host = tab?.url ? new URL(tab.url).hostname.replace(/^www\./, '') : '';
  const post = {
    platform: host,
    author: '',
    text: info.selectionText || (info.menuItemId === 'save-page' ? tab?.title || '' : info.linkText || ''),
    url: info.linkUrl || tab?.url || '',
  };
  const result = await saveToSheet(post);
  if (tab?.id) {
    chrome.tabs
      .sendMessage(tab.id, { type: 'SHOW_TOAST', result })
      .catch(() => {
        // コンテンツスクリプトが無いページではバッジで結果を表示
        chrome.action.setBadgeText({ text: result.ok ? '✓' : '!', tabId: tab.id });
        chrome.action.setBadgeBackgroundColor({ color: result.ok ? '#16a34a' : '#dc2626', tabId: tab.id });
        setTimeout(() => chrome.action.setBadgeText({ text: '', tabId: tab.id }), 3000);
      });
  }
});
