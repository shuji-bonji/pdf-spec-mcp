## 1. 前提

- [x] 1.1 提案の承認（`approved`・`pr` は人が書く）。「人が判断すること」の 1〜4

## 2. 受入テストを先に書く

- [x] 2.1 合成の仕様 PDF で、`get_definitions` の 0 件の応答に探した節と `search_spec` の案内があることを確かめる（今は落ちる）
- [x] 2.2 `list_specs` を最初に呼んだとき、どの仕様も `loaded: false` で、1 つを `get_section` で開いた後はその仕様だけ `loaded: true` で `pages` が数であることを確かめる（今は落ちる）
- [x] 2.3 `get_requirements` の説明文と応答の `note` に、veraPDF の `ruleId` と対応しないことが書かれていることを確かめる（今は落ちる）

## 3. 実装

- [x] 3.1 `get_definitions` のハンドラー、`pdf-registry.ts` の `SpecInfo`、`get_requirements` の説明文と応答
- [x] 3.2 README（英・日）、CHANGELOG（`[Unreleased]`）
- [x] 3.3 実装を戻して 2 のテストが落ちることを確かめる

## 4. 確かめる

- [x] 4.1 `npm test`・`npm run typecheck:tests`・`npm run check:imports`、`openspec validate --all`、`spec-ids check`
- [ ] 4.2 手元で `npm run test:e2e`（実際の仕様 PDF）
