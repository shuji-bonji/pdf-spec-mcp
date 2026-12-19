## ADDED Requirements

### Requirement: SPEC-PDFSPEC-LIST-SPECS-002 pages が null の理由を loaded で返す

`list_specs` は、仕様ごとに `loaded`（このプロセスでその仕様をすでに開いたか）を返す（SHALL）。`loaded` が `false` の仕様の `pages`・`outlineEntries` は `null` で、これは「まだ開いていない」の意味であり、「読めなかった」ではない（SHALL）。説明文にこの意味を書く（SHALL）。

#### Scenario: 最初の呼び出し

- **WHEN** サーバーを起動して最初に `list_specs` を呼ぶ
- **THEN** どの仕様も `loaded` が `false` で、`pages` は `null`

#### Scenario: 1 つを開いた後

- **WHEN** 1 つの仕様に `get_section` を呼んだ後で `list_specs` を呼ぶ
- **THEN** その仕様だけ `loaded` が `true` で、`pages` が数
