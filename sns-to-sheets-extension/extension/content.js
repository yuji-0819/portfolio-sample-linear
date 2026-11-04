// 各投稿に「保存」ボタンを追加し、クリックで投稿情報をスプレッドシートへ送る
(() => {
  const BTN_CLASS = 'sns2sheets-btn';
  const host = location.hostname;

  // ---- SNS ごとの投稿の取り出し方 ----
  const adapters = {
    x: {
      match: () => /(^|\.)x\.com$|(^|\.)twitter\.com$/.test(host),
      findPosts: () => document.querySelectorAll('article[data-testid="tweet"]'),
      mountPoint: (post) => post.querySelector('[role="group"]'),
      extract(post) {
        const text = post.querySelector('[data-testid="tweetText"]')?.innerText || '';
        const nameBlock = post.querySelector('[data-testid="User-Name"]');
        const spans = nameBlock ? [...nameBlock.querySelectorAll('span')].map((s) => s.innerText.trim()) : [];
        const author = spans.find((s) => s && !s.startsWith('@')) || '';
        const handle = spans.find((s) => s.startsWith('@')) || '';
        const time = post.querySelector('a[href*="/status/"] time');
        const link = time?.closest('a')?.href || location.href;
        return {
          platform: 'X',
          author,
          handle,
          text,
          url: link.split('?')[0].replace(/\/(analytics|photo\/\d+)$/, ''),
          postedAt: time?.getAttribute('datetime') || '',
        };
      },
    },
    bluesky: {
      match: () => host === 'bsky.app',
      findPosts: () =>
        document.querySelectorAll('[data-testid^="feedItem-by-"], [data-testid^="postThreadItem-by-"]'),
      mountPoint: (post) => post,
      extract(post) {
        const text = post.querySelector('[data-testid="postText"]')?.innerText || '';
        const handle = '@' + (post.getAttribute('data-testid') || '').replace(/^(feedItem|postThreadItem)-by-/, '');
        const postLink = [...post.querySelectorAll('a[href*="/post/"]')].pop();
        const profileLink = post.querySelector('a[href^="/profile/"]:not([href*="/post/"])');
        const author = profileLink?.innerText.split('\n')[0].trim() || '';
        return {
          platform: 'Bluesky',
          author,
          handle,
          text,
          url: postLink ? postLink.href : location.href,
          postedAt: postLink?.getAttribute('data-tooltip') || postLink?.getAttribute('aria-label') || '',
        };
      },
    },
  };

  const adapter = Object.values(adapters).find((a) => a.match());

  // ---- トースト表示 ----
  function toast(message, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `sns2sheets-toast sns2sheets-toast--${kind}`;
    el.textContent = message;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-visible'));
    setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => el.remove(), 300);
    }, 2500);
  }

  function showResult(result) {
    if (result?.ok && result.duplicate) toast('すでに保存済みの投稿です', 'info');
    else if (result?.ok) toast('スプレッドシートに保存しました ✓');
    else toast(result?.error || '保存に失敗しました', 'error');
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'SHOW_TOAST') showResult(msg.result);
  });

  if (!adapter) return;

  // ---- ボタン ----
  function createButton(post) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BTN_CLASS;
    btn.title = 'スプレッドシートに保存（Shift+クリックでメモ付き）';
    btn.setAttribute('aria-label', 'スプレッドシートに保存');
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm0 2v3H5V5h14ZM5 10h6v4H5v-4Zm0 6h6v3H5v-3Zm8 3v-3h6v3h-6Zm6-5h-6v-4h6v4Z"/></svg>';

    btn.addEventListener('click', async (e) => {
      // SNS 側のクリック（投稿詳細への遷移など）を止める
      e.preventDefault();
      e.stopPropagation();
      if (btn.disabled) return;

      const data = adapter.extract(post);
      if (e.shiftKey) {
        const memo = prompt('メモを入力（空欄可）');
        if (memo === null) return;
        data.memo = memo;
      }

      btn.disabled = true;
      btn.classList.add('is-loading');
      try {
        const result = await chrome.runtime.sendMessage({ type: 'SAVE_POST', post: data });
        showResult(result);
        if (result?.ok) btn.classList.add('is-saved');
      } catch (err) {
        toast('拡張機能が更新されました。ページを再読み込みしてください', 'error');
      } finally {
        btn.disabled = false;
        btn.classList.remove('is-loading');
      }
    });
    return btn;
  }

  function inject() {
    for (const post of adapter.findPosts()) {
      if (post.querySelector(`:scope .${BTN_CLASS}`)) continue;
      const mount = adapter.mountPoint(post);
      if (!mount) continue;
      const btn = createButton(post);
      if (mount === post) {
        btn.classList.add(`${BTN_CLASS}--floating`);
        if (getComputedStyle(post).position === 'static') post.style.position = 'relative';
      }
      mount.appendChild(btn);
    }
  }

  // タイムラインは無限スクロールで要素が増えるので監視する
  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      inject();
    });
  }).observe(document.body, { childList: true, subtree: true });

  inject();
})();
