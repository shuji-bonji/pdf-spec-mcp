## 1. 前提

- [x] 1.1 提案の承認（`approved`・`pr` は人が書く）。「人が判断すること」の 1〜3

## 2. 受入テストを先に書く

- [x] 2.1 附属書の子（鍵 `A.1 General`）を持つ合成の PDF で、`get_section`（`section: "A.1"`）が `A.1 General` を返すことを確かめる（今は落ちる）
- [x] 2.2 同じ番号で始まる鍵が 2 つある合成の outline で、`INVALID_ARGUMENT` と候補が返ることを確かめる
- [x] 2.3 `get_tables`・`get_requirements` でも同じことを確かめる
- [x] 2.4 `A.10` が `A.1` に当たらない（「番号と空白」で始まる鍵だけを見る）ことを確かめる

## 3. 実装

- [x] 3.1 `findSection` に、附属書の子の番号だけの入力の引き方を足す
- [x] 3.2 説明文と README（英・日）、CHANGELOG
- [x] 3.3 実装を戻して 2 のテストが落ちることを確かめる

## 4. 確かめる

- [x] 4.1 `npm test`・`npm run typecheck:tests`・`npm run check:imports`、`openspec validate --all`、`spec-ids check`
- [ ] 4.2 手元で `npm run test:e2e` と `npm run golden:check`（差が 0 件であること）
