const $ = (id) => document.getElementById(id);

function setStatus(text, kind = '') {
  $('status').textContent = text;
  $('status').className = kind;
}

async function load() {
  const { gasUrl = '', token = '' } = await chrome.storage.sync.get(['gasUrl', 'token']);
  $('gasUrl').value = gasUrl;
  $('token').value = token;
}

async function save() {
  const gasUrl = $('gasUrl').value.trim();
  const token = $('token').value.trim();
  if (gasUrl && !/^https:\/\/script\.google(usercontent)?\.com\//.test(gasUrl)) {
    setStatus('URL は https://script.google.com/... で始まる必要があります', 'error');
    return false;
  }
  await chrome.storage.sync.set({ gasUrl, token });
  setStatus('保存しました', 'ok');
  return true;
}

$('save').addEventListener('click', save);

$('test').addEventListener('click', async () => {
  if (!(await save())) return;
  setStatus('テスト送信中…');
  const result = await chrome.runtime.sendMessage({ type: 'TEST_CONNECTION' });
  if (result?.ok) setStatus('成功しました！スプレッドシートにテスト行が追加されています', 'ok');
  else setStatus(`失敗: ${result?.error || '不明なエラー'}`, 'error');
});

load();
