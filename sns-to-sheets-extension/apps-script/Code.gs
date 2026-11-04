/**
 * SNS → Google スプレッドシート 保存用 Web アプリ
 *
 * 使い方:
 *  1. 保存先のスプレッドシートを開き「拡張機能 > Apps Script」を開く
 *  2. このファイルの内容を貼り付けて保存
 *  3. 下の SECRET_TOKEN を好きな文字列に変更（拡張機能の設定にも同じ値を入れる）
 *  4. 「デプロイ > 新しいデプロイ > 種類: ウェブアプリ」
 *       - 次のユーザーとして実行: 自分
 *       - アクセスできるユーザー: 全員
 *  5. 発行された URL（https://script.google.com/macros/s/.../exec）を拡張機能の設定に貼る
 */

const SECRET_TOKEN = 'change-me'; // 拡張機能の「トークン」と同じ値にする
const SHEET_NAME = 'SNS保存';
const HEADERS = ['保存日時', 'SNS', '投稿者', 'ID', '本文', 'URL', '投稿日時', 'メモ'];

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    if (data.token !== SECRET_TOKEN) {
      return json_({ ok: false, error: 'トークンが一致しません' });
    }

    const sheet = getSheet_();

    // 同じ URL がすでに保存されていれば重複として扱う
    if (data.url) {
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        const urls = sheet.getRange(2, 6, lastRow - 1, 1).getValues().flat();
        if (urls.indexOf(data.url) !== -1) {
          return json_({ ok: true, duplicate: true });
        }
      }
    }

    sheet.appendRow([
      new Date(),
      data.platform || '',
      data.author || '',
      data.handle || '',
      data.text || '',
      data.url || '',
      toDateOrText_(data.postedAt),
      data.memo || '',
    ]);

    return json_({ ok: true, row: sheet.getLastRow() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

// ブラウザで URL を開いたときの動作確認用
function doGet() {
  return json_({ ok: true, message: 'SNS to Sheets is running' });
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setColumnWidth(5, 400);
  }
  return sheet;
}

// 日付として解釈できればDate、できなければ元の文字列のまま
function toDateOrText_(value) {
  if (!value) return '';
  const d = new Date(value);
  return isNaN(d.getTime()) ? String(value) : d;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
