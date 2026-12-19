---
spec_id: PDFSPEC
kind: tool
introduced_by: name-what-was-read
---
# list-specs Specification

## Purpose
`list_specs` ツールが、`PDF_SPEC_DIR` にある仕様書の一覧と、このコーパスで答えられない領域（`coverage.gaps`）を返すときの規則を定めます。この初版には、自動検出のパターンに当たらず読まなかった `.pdf` のファイルを `unrecognizedFiles` で名指す振る舞いだけを書きます。置いた文書が読まれていないことに、利用者が応答から気づけるようにすることが目的です。

## Requirements

### Requirement: SPEC-PDFSPEC-LIST-SPECS-001 認識しなかったファイルの名前を返す

`list_specs` は、`PDF_SPEC_DIR` にある `.pdf` のファイルのうち、どの自動検出のパターンにも当たらなかったものの名前を `unrecognizedFiles`（名前の昇順の配列）で返す（SHALL）。当たらなかったファイルが無ければ `[]` を返す（SHALL）。置いた文書が読まれていないことに、利用者が応答から気づけるようにするためである。

#### Scenario: パターンに無い PDF がある

- **WHEN** `PDF_SPEC_DIR` に、パターンに当たる PDF とパターンに無い名前の PDF（`notes-2026.pdf`）を置いて `list_specs` を呼ぶ
- **THEN** `unrecognizedFiles` は `["notes-2026.pdf"]` で、`specs` に `notes-2026.pdf` が無い

#### Scenario: すべて認識した

- **WHEN** パターンに当たる PDF だけを置いて `list_specs` を呼ぶ
- **THEN** `unrecognizedFiles` は `[]`

### Requirement: SPEC-PDFSPEC-LIST-SPECS-002 pages が null の理由を loaded で返す

`list_specs` は、仕様ごとに `loaded`（このプロセスでその仕様をすでに開いたか）を返す（SHALL）。`loaded` が `false` の仕様の `pages`・`outlineEntries` は `null` で、これは「まだ開いていない」の意味であり、「読めなかった」ではない（SHALL）。説明文にこの意味を書く（SHALL）。

#### Scenario: 最初の呼び出し

- **WHEN** サーバーを起動して最初に `list_specs` を呼ぶ
- **THEN** どの仕様も `loaded` が `false` で、`pages` は `null`

#### Scenario: 1 つを開いた後

- **WHEN** 1 つの仕様に `get_section` を呼んだ後で `list_specs` を呼ぶ
- **THEN** その仕様だけ `loaded` が `true` で、`pages` が数
