---
spec_id: PDFSPEC
kind: tool
introduced_by: explain-empty-results
---
# get-definitions Specification

## Purpose
`get_definitions` は、仕様の「Terms and definitions」の節から用語の定義を返す。この節だけを探すので、0 件のときは探した節と、本文を探す次の手を返す。

## Requirements

### Requirement: SPEC-PDFSPEC-GET-DEFINITIONS-001 0 件のときは、探した節と次の手を返す

`get_definitions` は、用語の節（「Terms and definitions」。仕様ごとの節番号は `DEFINITIONS_CLAUSE_BY_SPEC`）だけを探す。0 件のときは、応答に探した節の番号と題（`searchedSection`）と、本文を探す次の手（`search_spec` を同じ語で呼ぶ案内）を入れる（SHALL）。説明文に、0 件は「用語の節に項目が無い」であって「仕様に出てこない」ではないことを書く（SHALL）。

#### Scenario: 用語の節に無い語

- **WHEN** 用語の節に項目が無い語を `get_definitions` に渡す
- **THEN** `definitions` は空で、`searchedSection` に用語の節の番号があり、`next` に `search_spec` の案内がある
