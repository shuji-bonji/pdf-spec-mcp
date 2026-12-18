## ADDED Requirements

### Requirement: SPEC-PDFSPEC-GET-SECTION-014 附属書の子の節を番号だけで引く

`section` を取るツール（`get_section`・`get_tables`・`get_requirements`）は、`section` が英大文字 1 字と `.数` の繰り返しの形（`F.1`・`H.5`・`F.3.7`）で、その文字列と同じ鍵が無いときは、その文字列と空白 1 つで始まる鍵を探す（SHALL）。ちょうど 1 つあればその節を返し、2 つ以上あれば `INVALID_ARGUMENT` で候補の鍵をすべて示す（SHALL）。応答の `sectionNumber` は鍵のまま（附属書の子は題の全体）とする（SHALL）。

#### Scenario: 番号だけで引く

- **WHEN** 附属書の子の鍵が `A.1 General` の文書に、`get_section`（`section: "A.1"`）を呼ぶ
- **THEN** 成功し、`sectionNumber` は `A.1 General`

#### Scenario: 似た番号に当たらない

- **WHEN** 鍵 `A.10 Details` だけがある文書に、`section: "A.1"` で呼ぶ
- **THEN** `A.10 Details` を返さない
