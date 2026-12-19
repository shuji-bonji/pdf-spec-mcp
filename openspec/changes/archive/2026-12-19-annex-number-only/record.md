# 記録: annex-number-only

- 版: 提案の時点で pdf-spec-mcp 0.14.0（main `236b057`）。引ける入力が増えるだけなので minor の案
- きっかけ: shuji-bonji/pdf-spec-mcp#37（附属書の子を番号だけで引けない）
- 人が判断した箇所（2026-12-19、仕様 PR #43 のマージ）: 「人が判断すること」の 1〜3 を案のとおり。応答の `sectionNumber` は鍵（題の全体）のまま。番号が 2 つ以上の鍵に当たるときは候補を並べて断る。版は minor
- 受入テスト: `src/services/outline-resolver.test.ts`（4 件）と `src/services/pdf-service.test.ts`（4 件。`get_section`・`get_tables`・`get_requirements`）。実装を戻すと 4 件が落ちる。落ちないのは「似た番号に当たらない」2 件と「附属書の番号の形でない入力は広げない」で、引き方を広げすぎていないことの歯止め
- 実装: `outline-resolver.ts` の `annexChildMatches`（英大文字 1 字と `.数` の繰り返しの入力に、その番号と空白 1 つで始まる鍵を集める）。`findSection` は 1 つのときだけ返す。2 つ以上は `pdf-service.ts` の `throwIfAmbiguousAnnexChild` が `INVALID_ARGUMENT` で候補を並べる（`getOwnSectionContent` と `getRequirements` の 2 か所。`getTables` は `getSectionContent` を通る）
- 実装中に分かったこと: 節の索引の `sections` は 1 つの節を小文字の鍵でも持つので、候補は `flatOrder` から重複を除いて集める（`sections.values()` で集めると同じ節が 2 回並び、1 つの鍵でも「2 つ以上」と判定された）
- 仕様と実装のずれ: 無し
- 確かめていないこと: 実際の仕様 PDF での e2e と `npm run golden:check`（tasks 4.2、仕様 PDF はクラウドに無い）。附属書の子での番号の重複が実際の仕様にあるか
