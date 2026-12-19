---
approved: 2026-12-19
pr: 43
implementation: required
targets: [get-section]
---

# Proposal

## Why

附属書の子の節は、番号だけ（`F.1`・`H.5`・`F.3.7`）で引けず、`INVALID_ARGUMENT` になります（shuji-bonji/pdf-spec-mcp#37）。題まで書くと（`F.1 General`）引けます。本文の節（`7.9.7`）は番号だけで引けるので、条文を番号で引用するときに附属書だけ書き方が変わります。

原因: outline の附属書の子には節番号が無く、節の鍵が題の全体（`F.1 General`）になっています（`content-extractor.ts` の 40 行・101 行の注記、CLAUDE.md の落とし穴 2b）。`get_section` の `section` は、この鍵との完全一致で引きます（`pdf-service.ts` の `findSection`）。エラーの `Did you mean` は正しい鍵を示すので、2 回目の呼び出しで着けます。

## What Changes

- get-section（ADDED 014）: `section` が附属書の子の番号だけ（英大文字 1 字と `.数` の繰り返し）で、鍵が見つからないときは、「その番号と空白で始まる鍵」がちょうど 1 つあれば、それを引く。2 つ以上あれば、`INVALID_ARGUMENT` で候補を並べる。`section` を取るほかのツール（`get_tables`・`get_requirements`）も同じ引き方にする。

## 人が判断すること

1. **応答の `sectionNumber` を番号だけ（`F.1`）にし、題を `title` に分けるか**（#37 の「期待すること」の 2）。案は「今回は変えない」です。鍵が題の全体であることは、節の切り方（`trimToSectionStart` などの見出しの判定）と `.golden` の基準線にも関わり、変えると全節の差分を取り直す変更になります。この変更は、引く側だけを広げます。
2. **番号が 2 つ以上の鍵に当たるとき**。案は「候補を並べて断る」です（iso32000-2 の本文には 14.8.4.7.3 の重複がある。附属書での重複は確かめていません）。
3. **版**: 引ける入力が増えるだけなので minor の案です。

## Impact

- `F.1`・`H.5` などを番号だけで引ける。応答の形は変わらない
- このクラウド環境には仕様 PDF が無いので、実装のテストは合成の PDF（附属書の子を持つ outline）で書き、e2e（pdf17・iso32000-2 の `F.1`・`H.5`・`F.3.7`）は手元で回す
