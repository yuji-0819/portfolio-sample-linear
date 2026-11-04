# SNS to Sheets

SNS のいい投稿をワンクリックで Google スプレッドシートに保存する Chrome 拡張機能です。

- **X (Twitter) / Bluesky**: 各投稿にスプレッドシートのアイコンボタンが追加されます。クリックで保存、**Shift+クリック**でメモ付き保存。
- **その他のサイト（Threads, Instagram, Facebook など）**: 右クリックメニューから「選択したテキスト / リンク / このページ」を保存できます。
- 同じ URL の投稿は二重登録されません。

保存される列: `保存日時 | SNS | 投稿者 | ID | 本文 | URL | 投稿日時 | メモ`

## セットアップ（5 分）

### 1. スプレッドシート側（Apps Script）

1. 保存先にしたい Google スプレッドシートを新規作成して開く
2. メニュー「拡張機能 → Apps Script」
3. `apps-script/Code.gs` の中身を丸ごと貼り付け
4. `SECRET_TOKEN = 'change-me'` を自分だけの文字列に変更して保存
5. 右上「デプロイ → 新しいデプロイ」→ 歯車から「ウェブアプリ」を選択
   - 次のユーザーとして実行: **自分**
   - アクセスできるユーザー: **全員**
6. 「デプロイ」→ Google の権限確認を許可 → 表示された **ウェブアプリ URL**（`…/exec`）をコピー

> `Code.gs` を後から書き換えた場合は「デプロイを管理 → 編集 → バージョン: 新バージョン」で再デプロイしてください。

### 2. Chrome 拡張機能

1. Chrome で `chrome://extensions` を開く
2. 右上の「デベロッパーモード」をオン
3. 「パッケージ化されていない拡張機能を読み込む」→ `extension` フォルダを選択
4. ツールバーの拡張機能アイコンをクリック → 設定画面が開く
5. ウェブアプリ URL とトークンを入力 →「接続テスト」
6. スプレッドシートに「SNS保存」シートとテスト行ができていれば完了

## ファイル構成

```
apps-script/Code.gs      スプレッドシートに書き込む Web アプリ
extension/manifest.json  拡張機能の定義 (Manifest V3)
extension/content.js     投稿へのボタン追加・投稿情報の抽出
extension/content.css    ボタンとトーストのスタイル
extension/background.js  Apps Script への送信・右クリックメニュー
extension/options.*      設定画面
```

## 補足

- X / Bluesky の画面構造が変わるとボタンが出なくなることがあります。その場合は `content.js` の `adapters` 内のセレクタを調整してください。
- 対応 SNS を増やすときは `content.js` の `adapters` に追加し、`manifest.json` の `matches` にドメインを足します。
