---
approved: 2026-12-19
pr: 42
implementation: required
targets: [get-definitions, list-specs, get-requirements]
---

# Proposal

## Why

3 つのツールの応答で、「無い」「まだ読んでいない」「別の番号」が、受け側から区別できません。どれも Grok Build 1.0.104 の評価で、エージェントが別の呼び出しで補っていた件です。

1. **shuji-bonji/pdf-spec-mcp#38**: `get_definitions` は用語の節（iso32000-2 は第 3 節、pdf17 は第 4 節。`DEFINITIONS_CLAUSE_BY_SPEC`）だけを探します。0 件のとき `definitions: []` だけが返り、「仕様に出てこない」のか「用語の節に項目が無い」のかが分かりません（`outline` は本文 12.3.3 にあるが、用語の節には無い）。
2. **#39**: `list_specs` の `pages`・`outlineEntries` は、そのプロセスで仕様を初めて開いたときに入ります（`pdf-registry.ts` の `enrichSpecInfo`）。開いていない仕様は `null` で、理由がありません。同じ呼び出しでも、値が入る仕様が変わります。索引のディスクキャッシュ（`index-store.ts`）は `search` と `requirements` だけを保存していて、ページ数を持っていないので、キャッシュから補うことはできません（コードで確認）。
3. **#40**: `get_requirements` の `R-<節>-<連番>` は、このサーバーが節の中で見つけた順の番号です。veraPDF の `ruleId`（`ISO 14289-1:2014 7.1-3`）も同じ形ですが、連番は veraPDF のプロファイルの採番で、対応しません（`R-7.1-3` と veraPDF の `7.1-3` は別の文）。

## What Changes

- get-definitions（ADDED 001。新しい capability）: 0 件のとき、探した節（番号と題）と、本文を探す次の手（`search_spec`）を応答に入れる。説明文に、0 件は「用語の節に項目が無い」の意味だと書く。
- list-specs（ADDED 002）: `pages`・`outlineEntries` が `null` の仕様には、`loaded: false`（このプロセスでまだ開いていない）を付ける。開いた仕様は `loaded: true`。説明文に `null` の意味を書く。
- get-requirements（ADDED 009）: 説明文と応答の `note` に、`R-<節>-<連番>` の連番は veraPDF の `ruleId` の連番と対応しない、対応させるのは節の番号まで、と書く。

## 人が判断すること

1. **#39 の直し方**。案は「`loaded` を返す」です。もう 1 つの案（`list_specs` のときに全部の仕様を開いてページ数を数える）は、17 個の仕様を開くので最初の呼び出しが遅くなります。
2. **#40 の ID の形を変えるか**（#40 の「期待すること」の 2）。案は「変えない」です。ID を記録している利用者の側に影響するため、説明で区別します。
3. **#40 の関係先**: pdf-verify-mcp の `validate_clauses` の説明文と、pdf-trust・pdf-publish の `SKILL.md` に、veraPDF の `ruleId` から条文を引く手順があれば「節の番号で `get_section` を引く」に直します。これは別のリポジトリの PR にします。
4. **版**: 応答に項目が増えるので minor の案です。

## Impact

- `get_definitions` の 0 件の応答に `searchedSection`・`next` が増える
- `list_specs` の各仕様に `loaded` が増える
- 確かめは合成の PDF の単体テストで行える。e2e（実際の仕様 PDF）は手元で回す
