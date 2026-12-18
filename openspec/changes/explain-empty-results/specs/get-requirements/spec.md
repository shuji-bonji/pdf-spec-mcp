## ADDED Requirements

### Requirement: SPEC-PDFSPEC-GET-REQUIREMENTS-009 要件の ID が veraPDF の規則の番号と対応しないことを書く

`get_requirements` の説明文と応答の `note` に、要件の ID `R-<節>-<連番>` の連番はこのサーバーが節の中で見つけた順の番号で、veraPDF の `ruleId`（`ISO 14289-1:2014 7.1-3` など）の連番とは対応しないこと、対応させてよいのは節の番号までであることを書く（SHALL）。

#### Scenario: 説明文と応答

- **WHEN** `tools/list` で `get_requirements` の説明文を読み、`get_requirements` を呼ぶ
- **THEN** どちらにも、連番が veraPDF の `ruleId` と対応しないことが書かれている
