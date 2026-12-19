# 記録: explain-empty-results

- 版: 提案の時点で pdf-spec-mcp 0.14.0（main `2d95e0e`）。応答に項目が増えるので minor の案
- きっかけ: shuji-bonji/pdf-spec-mcp#38・#39・#40（Grok Build 1.0.104 の評価）
- 人が判断した箇所（2026-12-19、仕様 PR #42 のマージ）: 「人が判断すること」の 1〜4 を案のとおり。#39 は `loaded` を返す（全仕様を開いて数える案は採らない）。#40 の ID の形は変えない。関係先（verify の `validate_clauses`、pdf-trust・pdf-publish の SKILL.md）は別のリポジトリの PR。版は minor
- 受入テスト: `src/services/pdf-service.test.ts`（GET-DEFINITIONS-001 の 2 件、GET-REQUIREMENTS-009 の 1 件）、`src/list-specs.test.ts`（LIST-SPECS-002 の 3 件）、`src/registry.test.ts`（説明文の 3 件。MCP の `tools/list` 越し）。実装を戻すと 9 件中 8 件が落ちる（落ちないのは「見つかったときは searchedSection を付けない」）
- 実装:
  - `SpecInfo.loaded`: 登録したときは `false`、`enrichSpecInfo` にページ数が渡ったら `true`、ファイルが差し替わったら `false` に戻す（`pages`・`outlineEntries` と同じ扱い）
  - `getDefinitions`: 0 件のときだけ `searchedSection`（節の題は節の索引から）と `next`（`call_search_spec`）を返す
  - `getRequirements`: 応答に `note`（`REQUIREMENT_ID_NOTE`）を常に置く
  - 説明文 3 つ、README（英・日）、CHANGELOG `[Unreleased]`
- 仕様と実装のずれ: 無し
- 確かめていないこと: 実際の仕様 PDF での e2e（tasks 4.2、仕様 PDF は配布しないのでクラウドに無い）。`outline` が iso32000-2 の第 3 節に無いことは Issue #38 の記述によるもので、ここでは合成の文書で確かめた
