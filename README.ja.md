# PDF SPEC MCP Server

[![CI](https://github.com/shuji-bonji/pdf-spec-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/shuji-bonji/pdf-spec-mcp/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@shuji-bonji/pdf-spec-mcp)](https://www.npmjs.com/package/@shuji-bonji/pdf-spec-mcp)

[English README](README.md)

ISO 32000（PDF）仕様書への構造化アクセスを提供する MCP（Model Context Protocol）サーバーです。LLM が PDF 仕様書をナビゲート・検索・分析するためのツールを提供します。

> [!IMPORTANT]
> **これは仕様の「参照」であって、ルールエンジンではありません。**
> 本サーバーが行うのは ISO 32000 の**条文を取り出して構造化すること**です
> （節・表・用語定義・`shall`/`should`/`may` の要件抽出）。
> **PDF ファイルを検査しません**し、ある文書が規格に適合しているかどうかも答えられません。
> 適合判定は [pdf-verify-mcp](https://github.com/shuji-bonji/pdf-verify-mcp) の
> `validate_conformance` / `evaluate_policy` が下します。
>
> この区別が要るのは、**3 つの別物が混同されやすい**からです:
> **宣言** — ファイルが自分で書いたラベル。「私は PDF/A です」とメタデータに書いてあるだけ。書いてあることは、証拠にならない ／
> **適合** — 規格どおりであること。全部を証明する手段はなく、規格破りを見つけることしかできない ／
> **検証** — 検証器（veraPDF など）が、自分の持っている検査項目で見た結果。パスは「この検査では落ちなかった」であり、規格に適合している、ではない。
> ここで `shall` を読むと「規格が何を要求しているか」は分かりますが、
> 「あなたのファイルがそれを満たしているか」は分かりません。
>
> **検索がヒットしないことは「要件が存在しない」証拠ではなく「答えられない」を意味します。**
> ISO 19005（PDF/A）と ETSI PAdES は本コーパスの対象外です（`list_specs` の `coverage.gaps` を参照）。

### PDF family の各サーバーが「すること」と「しないこと」

| サーバー | すること | **しないこと** |
|---|---|---|
| **pdf-spec-mcp**（本サーバー） | PDF 関連 17 文書の条文検索・取得・要件抽出 | **ルールエンジンではない。** 業務ルールの定義・PDF ファイルの検査・スキーマ検証は一切しない。ISO 19005（PDF/A）本文は非収録 |
| [pdf-reader-mcp](https://github.com/shuji-bonji/pdf-reader-mcp) | テキスト / 表 / 構造木 / フォント / 注釈 / 画像 / 署名**フィールドの構造**の抽出 | **暗号検証をしない。** 増分更新の履歴を読まない。オブジェクト ID → 描画座標を返さない。OCR しない |
| [pdf-writer-mcp](https://github.com/shuji-bonji/pdf-writer-mcp) | 生成・ページ操作・タグ付け・フォーム・注釈・メタデータ・添付・PDF/A-3b の器付け | **署名を付与しない。** 仕様どおりであることは保証しない — 書けるのは**ラベル**であって、規格どおりであることではない |
| [pdf-verify-mcp](https://github.com/shuji-bonji/pdf-verify-mcp) | 適合性検証（veraPDF 委譲）・署名の暗号検証・改ざん検知・4 値ポリシー判定 | **規格どおりであることは証明しない**（規格破りを見つけることしかできない）。署名者の身元を保証しない（trust anchor 必須）。内容の真偽を判定しない |

> [!IMPORTANT]
> **PDF 仕様書ファイルは同梱されていません。**
> このサーバーを利用するには、PDF 仕様書を別途入手し、ローカルディレクトリに配置する必要があります。
>
> **入手先:** [PDF Association — Sponsored Standards](https://pdfa.org/sponsored-standards/)
>
> 詳しくは「[セットアップ](#セットアップ)」を参照してください。

## 特徴

- **マルチ仕様対応** — 最大17の PDF 関連文書を自動検出（ISO 32000-2、PDF/UA、Tagged PDF ガイド等）
- **構造化コンテンツ抽出** — 見出し・段落・リスト・テーブル・注記をセクション単位で取得
- **全文検索** — セクションコンテキスト付きキーワード検索
- **要件抽出** — ISO 規約に基づく規範的言語（shall / must / may）の抽出
- **用語定義検索** — 「用語と定義」の節（ISO 32000-2 は第 3 節、ISO 32000-1 は第 4 節）からの用語検索
- **テーブル抽出** — 複数ページにまたがるテーブル検出とヘッダーマージ
- **バージョン比較** — PDF 1.7 と PDF 2.0 のセクション構造差分
- **並行処理** — 大規模ドキュメントのチャンク並行ページ処理
- **索引のディスクキャッシュ** — 検索索引と要件の全走査を PDF ごとに 1 回だけ構築し、以後のプロセスはディスクから読む（ISO 32000-2: 約 6 秒 → 約 0.2 秒）

## アーキテクチャ

```mermaid
graph  LR
    subgraph Client["MCP クライアント"]
        LLM["LLM<br/>(Claude, etc.)"]
    end

    subgraph Server["PDF Spec MCP Server"]
        direction TB
        MCP["MCP Server<br/>index.ts"]

        subgraph Tools["Tools Layer"]
            direction LR
            T1["list_specs"]
            T2["get_structure"]
            T3["get_section"]
            T4["search_spec"]
            T5["get_requirements"]
            T6["get_definitions"]
            T7["get_tables"]
            T8["compare_versions"]
        end

        subgraph Services["Services Layer"]
            direction LR
            REG["Registry<br/>PDF 自動検出"]
            LOADER["Loader<br/>LRU キャッシュ"]
            SVC["PDFService<br/>オーケストレーション"]
            CMP["CompareService<br/>バージョン比較"]
        end

        subgraph Extractors["Extractors"]
            direction LR
            OUTLINE["OutlineResolver<br/>目次・セクション索引"]
            CONTENT["ContentExtractor<br/>構造化抽出"]
            SEARCH["SearchIndex<br/>全文検索"]
            REQ["RequirementExtractor"]
            DEF["DefinitionExtractor"]
        end

        subgraph Utils["Utils"]
            direction LR
            CACHE["LRU Cache"]
            CONC["Concurrency"]
            VALID["Validation"]
        end
    end

    subgraph PDFs["PDF 仕様書ファイル (別途入手)"]
        direction LR
        PDF1["ISO 32000-2<br/>(PDF 2.0)"]
        PDF2["ISO 32000-1<br/>(PDF 1.7)"]
        PDF3["TS 32001–32005<br/>PDF/UA 等"]
    end

    LLM <-->|"stdio / JSON-RPC"| MCP
    MCP --> Tools
    Tools --> Services
    Services --> Extractors
    Services --> Utils
    LOADER --> PDFs
    REG -->|"ファイル名パターン<br/>自動検出"| PDFs

    style Client fill:#e8f4f8,stroke:#2196F3
    style PDFs fill:#fff3e0,stroke:#FF9800
    style Tools fill:#e8f5e9,stroke:#4CAF50
    style Services fill:#f3e5f5,stroke:#9C27B0
    style Extractors fill:#fce4ec,stroke:#E91E63
    style Utils fill:#f5f5f5,stroke:#9E9E9E
```

### レイヤー構成

| レイヤー       | 役割                                                               |
| -------------- | ------------------------------------------------------------------ |
| **Tools**      | MCP ツールスキーマ定義 & ハンドラー（入力バリデーション）          |
| **Services**   | ビジネスロジック（PDF レジストリ、ローダー、オーケストレーション） |
| **Extractors** | PDF からの情報抽出（目次、コンテンツ、検索、要件、定義）           |
| **Utils**      | 共通ユーティリティ（キャッシュ、並行処理、バリデーション）         |

## セットアップ

### 1. PDF 仕様書の入手

> [!WARNING]
> PDF 仕様書は **著作権で保護されたドキュメント** であり、このパッケージには含まれていません。
> 以下から入手し、任意のローカルディレクトリに配置してください。

| 文書                      | 入手先                                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| ISO 32000-2 (PDF 2.0)     | [PDF Association](https://pdfa.org/resource/iso-32000-pdf/)                                     |
| ISO 32000-1 (PDF 1.7)     | [Adobe (無償)](https://opensource.adobe.com/dc-acrobat-sdk-docs/pdfstandards/PDF32000_2008.pdf) |
| TS 32001–32005, PDF/UA 等 | [PDF Association — Sponsored Standards](https://pdfa.org/sponsored-standards/)                  |

以下の全17ファイルに対応しています。すべてを揃える必要はなく、必要な仕様書だけ配置すれば動作します（最低限 ISO 32000-2 を推奨）。

```
pdf-specs/
│
│ ── 標準 ──────────────────────────────────
├── ISO_32000-2_sponsored_EC3.pdf          # iso32000-2  : PDF 2.0 EC3（推奨・主対象。EC2にもフォールバック）
├── ISO_32000-2-2020_sponsored.pdf         # iso32000-2-2020 : PDF 2.0 原版
├── PDF32000_2008.pdf                      # pdf17       : PDF 1.7（バージョン比較用）
├── pdfreference1.7old.pdf                 # pdf17old    : Adobe PDF Reference 1.7
│
│ ── 技術仕様（TS）──────────────────────────
├── ISO_TS_32001-2022_sponsored_EC3.pdf    # ts32001     : ハッシュ拡張 (SHA-3)
├── ISO_TS_32002-2022_sponsored_EC3.pdf    # ts32002     : 電子署名拡張 (ECC/PAdES)
├── ISO_TS_32003-2023_sponsored.pdf        # ts32003     : AES-GCM 暗号化
├── ISO-TS-32004-2024_sponsored.pdf        # ts32004     : 整合性保護
├── ISO-TS-32005-2023-sponsored.pdf        # ts32005     : 名前空間マッピング
│
│ ── PDF/UA（アクセシビリティ）──────────────
├── ISO-14289-1-2014-sponsored.pdf         # pdfua1      : PDF/UA-1
├── ISO-14289-2-2024-sponsored.pdf         # pdfua2      : PDF/UA-2
│
│ ── ガイド ─────────────────────────────────
├── Tagged-PDF-Best-Practice-Guide.pdf     # tagged-bpg  : Tagged PDF ベストプラクティス
├── Well-Tagged-PDF-WTPDF-1.0.pdf          # wtpdf       : Well-Tagged PDF
├── PDF-Declarations.pdf                   # declarations: PDF Declarations
│
│ ── アプリケーションノート ─────────────────
├── PDF20_AN001-BPC.pdf                    # an001       : Black Point Compensation
├── PDF20_AN002-AF.pdf                     # an002       : Associated Files
└── PDF20_AN003-ObjectMetadataLocations.pdf # an003      : Object Metadata
```

### 2. インストール

このパッケージは MCP クライアントから起動される CLI バイナリ（`pdf-spec-mcp`）を提供します。
**通常は手動でインストールする必要はありません** — 次のステップのように MCP クライアント側で `npx @shuji-bonji/pdf-spec-mcp@latest` を指定してください。

シェルから直接動作確認したい場合（デバッグ用途など）:

```bash
PDF_SPEC_DIR=/path/to/pdf-specs npx -y @shuji-bonji/pdf-spec-mcp@latest
```

グローバルインストールしたい場合（任意）:

```bash
npm install -g @shuji-bonji/pdf-spec-mcp
PDF_SPEC_DIR=/path/to/pdf-specs pdf-spec-mcp
```

### 3. MCP クライアント設定

#### 環境変数

| 変数                 | 説明                                                                 | デフォルト                                 |
| -------------------- | -------------------------------------------------------------------- | ------------------------------------------ |
| `PDF_SPEC_DIR`       | PDF 仕様書ファイルが格納されたディレクトリ                           | （必須）                                   |
| `PDF_SPEC_CACHE_DIR` | 索引キャッシュの置き場所（[索引キャッシュ](#索引キャッシュ) を参照） | `${XDG_CACHE_HOME:-~/.cache}/pdf-spec-mcp` |
| `PDF_SPEC_CACHE`     | `off` で索引キャッシュを読みも書きもしない                           | on                                         |

#### Claude Desktop

`claude_desktop_config.json` に追加：

```json
{
  "mcpServers": {
    "pdf-spec": {
      "command": "npx",
      "args": ["-y", "@shuji-bonji/pdf-spec-mcp@latest"],
      "env": {
        "PDF_SPEC_DIR": "/path/to/pdf-specs"
      }
    }
  }
}
```

> [!IMPORTANT]
> **`@latest` を付ける（またはバージョンを固定する）。** バージョン指定なしの `npx -y <pkg>` は
> **最初にキャッシュしたものを使い続ける** — `-y` はインストールの確認を省くだけで、更新は確認しない。
> 指定なしだと数ヶ月前のリリースが動き続けることがある。`@latest` を付けると npx が起動のたびに
> レジストリを確認する。再現性が要るなら `@0.4.0` のように固定する。
> 古いキャッシュを消すには `rm -rf ~/.npm/_npx`。

#### Cursor / VS Code

`.cursor/mcp.json` または VS Code の MCP 設定に追加：

```json
{
  "mcpServers": {
    "pdf-spec": {
      "command": "npx",
      "args": ["-y", "@shuji-bonji/pdf-spec-mcp@latest"],
      "env": {
        "PDF_SPEC_DIR": "/path/to/pdf-specs"
      }
    }
  }
}
```

#### Claude Code のプラグインとして入れた場合

プラグインの設定（`.claude-plugin/plugin.json`）は `"PDF_SPEC_DIR": "${PDF_SPEC_DIR}"` と書いており、
`${VAR}` の置き換えはサーバーを起動するホストに任せています。ホストによっては置き換えません。

| ホスト | プラグインの `env` の `${VAR}` を置き換えるか | 代わりに絶対パスを書く場所 |
| --- | --- | --- |
| Claude Code（ターミナル） | 置き換える | — |
| Grok Build 1.0.30 | 置き換えない | `~/.grok/config.toml` の `[mcp_servers.pdf-spec]` |
| Claude デスクトップアプリから「このコンピュータにリンク」したクラウドセッション（プラグインのツール） | 置き換えない | デスクトップアプリが読むローカル MCP 設定 |

置き換えられずに渡ると、全ツールが `REGISTRY_ERROR` を返します。メッセージは
`PDF_SPEC_DIR is the unexpanded text "${PDF_SPEC_DIR}"` で始まり、`next_actions` の先頭は
`set_absolute_path_in_host_config` です。ディレクトリが無いのではなく、ホストの設定の問題です。
ホスト側の設定ファイルに絶対パスを書いて、サーバーを再起動してください。
ホストごとの手順: <https://shuji-bonji.github.io/pdf-agent-stack/ja/reference/env-vars>

## 索引キャッシュ

仕様書の全ページを走査する操作が 2 つあります。仕様ごとの初回の `search_spec`（全文検索索引の構築。
ISO 32000-2 の 1023 ページで、ノート PC で約 6 秒）と、`section` を指定しない `get_requirements`
（全セクションの走査。約 11 秒）です。それ以外の操作は必要なページしか開かず、1 秒未満で返ります。

0.5.0 からこの 2 つの結果は初回構築のあとディスクに書かれ、以後のプロセスはそれを読みます。
セッションごとにサーバを起動する MCP クライアントでも、構築を毎回払うことは無くなります。
2 回目のプロセスでは同じ `search_spec` が約 0.2 秒、要件の全走査が約 0.02 秒で返り、
索引の中身は構築したものとバイト単位で同じです。

- **置き場所:** `${PDF_SPEC_CACHE_DIR:-${XDG_CACHE_HOME:-~/.cache}/pdf-spec-mcp}/v1/<version>/<spec>.<kind>.<sha256 先頭16桁>.json`。
  17 仕様の全体で package の版ごとに約 18 MB。
- **キー:** package の版・`pdfjs-dist` の版・spec id・PDF の SHA-256。PDF の差し替え、サーバの更新、
  pdfjs の更新のどれでも外れて作り直します。古い版のエントリは残します（別のインストールが
  使っていることがあります）。`--clear-cache` で全部消えます。
- **失敗は「外れ」であってエラーではない:** 読めない・途中で切れている・別物のファイルは作り直し、
  書けないディレクトリは stderr に 1 回だけ報告してキャッシュ無しで動き続けます。
- **利用者が用意した PDF から利用者の機械上に作る派生物です。** パッケージには含まれず、
  再配布してはいけません（仕様書は著作物です）。

検索そのものは変わりません。同じメモリ上の構造を同じコードが走査します。変わるのは、その構造が
どこから来るか（構築か読込か）だけです。

### 事前構築

キャッシュはツールが触った仕様から順に埋まります。インストール直後・更新後・cron から、全仕様を
先に作っておくには CLI を使います（ツールと同じ経路を通り、仕様を 1 つずつ直列に処理して終了します）。

```bash
PDF_SPEC_DIR=/path/to/pdf-specs npx -y @shuji-bonji/pdf-spec-mcp@latest --build-cache
#   --spec=iso32000-2,pdf17   この仕様だけ
#   --force                   有効なエントリがあっても作り直す
npx -y @shuji-bonji/pdf-spec-mcp@latest --cache-info     # ディレクトリ・キー・エントリ一覧
npx -y @shuji-bonji/pdf-spec-mcp@latest --clear-cache    # ディレクトリごと削除
```

17 仕様の全体構築はノート PC で 1 分程度です。

## 提供ツール

全ツールで `spec` パラメータにより対象仕様を切り替えられます（デフォルト: `iso32000-2`）。

> **Note:** 以前検討されていた `get_ts_section` は、`get_section` に `spec` パラメータを追加することで統合されました。
> TS 仕様や PDF/UA も同じツールセットで参照できます。

| ツール             | 説明                                            |
| ------------------ | ----------------------------------------------- |
| `list_specs`       | 検出済みの全 PDF 仕様一覧をメタデータ付きで取得 |
| `get_structure`    | セクション階層（目次）を深さ指定で取得          |
| `get_section`      | 指定セクションの構造化コンテンツを取得          |
| `search_spec`      | 仕様書内の全文キーワード検索                    |
| `get_requirements` | 規範的要件（shall/must/may）を抽出              |
| `get_definitions`  | 用語定義を検索                                  |
| `get_tables`       | セクション内のテーブル構造を抽出                |
| `compare_versions` | PDF 1.7 と PDF 2.0 のセクション構造を比較       |

### `list_specs` — 仕様一覧

利用可能な全仕様書の一覧を取得します。他のツールで使う `spec` ID を確認できます。

`pages` と `outlineEntries` は、このプロセスで仕様を初めて開いたときに入ります。それまでは `null` で、`loaded` が `false` です。これは「まだ開いていない」の意味で、「読めなかった」ではありません。

```jsonc
// 全仕様を一覧
{ }

// カテゴリでフィルタ
{ "category": "ts" }        // 技術仕様のみ
{ "category": "pdfua" }     // PDF/UA のみ
{ "category": "guide" }     // ガイド文書のみ
```

### `get_structure` — 目次取得

仕様書のセクション階層（目次ツリー）を取得します。

```jsonc
// PDF 2.0 のトップレベルセクションのみ
{ "max_depth": 1 }

// 2階層まで展開
{ "max_depth": 2 }

// TS 32002（電子署名）の全構造
{ "spec": "ts32002" }

// PDF/UA-2 の構造
{ "spec": "pdfua2", "max_depth": 2 }
```

### `get_section` — セクション内容取得

指定セクションの構造化コンテンツ（見出し・段落・リスト・テーブル・注記）を取得します。
親セクションはサブツリー全体（自身の前文 + 全サブセクションを文書順）を返します。最上位の節は非常に大きくなるため、分かる範囲で最も具体的な節番号を指定してください。

応答には `pageRange` と `boundary` が付きます。`boundary` は、内容の両端をどこで切ったかを示します。

| `boundary.start` | 意味 |
|---|---|
| `heading` | 自節の見出しが見つかり、先頭ページのそれより前の文字を捨てた |
| `page` | 見出しが見つからず、先頭ページの先頭から返している。前の節の末尾を含む可能性がある |

| `boundary.end` | 意味 |
|---|---|
| `heading` | 次の節の見出しで切った |
| `page` | 最終ページの末尾で終わり、次の節はそれより後のページから始まる |
| `page_shared` | 次の節が最終ページで始まるが、その見出しが見つからなかった。次の節の文字を含む可能性がある |
| `next_page_unclaimed` | 次の節が翌ページで始まるが、その見出しが翌ページで見つからなかった。この節の末尾が翌ページにあっても含まれていない |
| `document` | 文書の最後の節 |

`heading` / `heading`、`heading` / `page`、`heading` / `document` 以外の組み合わせはページの端で切れています。内容を根拠にする前に、隣の節も読んでください。親節では `start` が親自身の値、`end` が最後の子孫の値です。

附属書の子の節は outline に番号が無いので、`sectionNumber` は題の全体（`F.1 General`）です。`get_section`・`get_tables`・`get_requirements` は番号だけ（`F.1`・`F.3.7`）でも引けます。その番号と空白で始まる鍵を 1 つ探します（`A.1` で `A.10 Details` は引きません）。同じ番号で始まる節が 2 つあるときは、`INVALID_ARGUMENT` で両方の鍵を示します。

```jsonc
// PDF 2.0 のセクション 7.3.4.2（Literal Strings）
{ "section": "7.3.4.2" }

// 附属書の子の節を番号だけで（鍵は題の全体「F.1 General」）
{ "section": "F.1" }

// PDF 2.0 の Annex A
{ "section": "Annex A" }

// TS 32002 のセクション 5
{ "spec": "ts32002", "section": "5" }

// PDF/UA-2 のセクション 8（Tagged PDF）
{ "spec": "pdfua2", "section": "8" }
```

### `search_spec` — 全文検索

仕様書内をキーワード検索し、セクションコンテキスト付きの結果を返します。仕様ごとの初回呼び出しで
索引を構築し（数秒）、以後はディスクのキャッシュを読みます（[索引キャッシュ](#索引キャッシュ) を参照）。

```jsonc
// PDF 2.0 で "digital signature" を検索
{ "query": "digital signature" }

// 結果数を制限
{ "query": "font", "max_results": 5 }

// TS 32002 内で検索
{ "spec": "ts32002", "query": "CMS" }
```

### `get_requirements` — 要件抽出

ISO 規約に基づく規範的要件（shall / must / may）を抽出します。

`sectionsCutByPage` は、対象範囲のうちページの端で切れた節の一覧です（`get_section` の `boundary` を参照）。その節の要件は隣の節の文を含むか、末尾を欠いている可能性があります。すべて見出しで切れていれば空です。

要件の ID `R-<節>-<連番>` の連番は、このサーバーが節の中で文を見つけた順の番号です。veraPDF の `ruleId`（`ISO 14289-1:2014 7.1-3`）も同じ形ですが、連番は veraPDF のプロファイルが付けた番号で、`R-7.1-3` と veraPDF の `7.1-3` は別の文です。veraPDF の規則から条文を引くときは、節の番号（`7.1`）で `get_section` を呼んでください。応答の `note` にも同じことを書いています。

```jsonc
// セクション 12.8 の全要件
{ "section": "12.8" }

// "shall" 要件のみ
{ "section": "12.8", "level": "shall" }

// "shall not" 要件のみ
{ "section": "7.3", "level": "shall not" }

// PDF/UA-2 の要件
{ "spec": "pdfua2", "section": "8", "level": "shall" }
```

### `get_definitions` — 用語定義検索

「用語と定義」の節から用語を検索します。ISO 32000-2 は第 3 節（71 語）、ISO 32000-1 / `pdf17` は第 4 節（48 語）です。各結果の `section` は原文に印刷されている番号（`3.12`、`4.11`）です。

探すのはこの節だけです。0 件は「用語の節に項目が無い」の意味で、「仕様に出てこない」ではありません（`outline` は本文の 12.3.3 で定義されていますが、第 3 節にはありません）。0 件の応答には、探した節の番号と題（`searchedSection`）と、同じ語で `search_spec` を呼ぶ案内（`next`）が入ります。

```jsonc
// "font" に関する定義を検索
{ "term": "font" }

// 全定義を一覧
{ }

// PDF/UA の用語定義
{ "spec": "pdfua2", "term": "artifact" }
```

### `get_tables` — テーブル抽出

セクション内のテーブル構造（ヘッダー・行・キャプション）を抽出します。複数ページにまたがるテーブルも自動マージされます。

応答には `pageRange`（表を読んだページ）と `boundary`（`get_section` を参照）が付きます。`totalTables: 0` は「そのページに Table 要素が無かった」ことを意味し、`boundary` がページ切りのときは、そのページが節の全部とは限りません。

```jsonc
// セクション 7.3.4.2 の全テーブル（Table 3 — エスケープシーケンス）
{ "section": "7.3.4.2" }

// 特定のテーブルのみ（0始まりのインデックス）
{ "section": "7.3.4.2", "table_index": 0 }

// TS 仕様のテーブル
{ "spec": "ts32002", "section": "5" }
```

### `compare_versions` — バージョン比較

PDF 1.7（ISO 32000-1）と PDF 2.0（ISO 32000-2）のセクション構造を比較します。タイトルベースの自動マッチングにより、一致・追加・削除されたセクションを検出します。

> [!NOTE]
> このツールには PDF 1.7 (`PDF32000_2008.pdf`) と PDF 2.0 の両方が `PDF_SPEC_DIR` に必要です。

```jsonc
// セクション 12.8（Digital Signatures）の差分
{ "section": "12.8" }

// トップレベルの全セクション比較
{ }
```

## 対応仕様

`PDF_SPEC_DIR` 内の PDF ファイルをファイル名パターンで自動検出します：

| カテゴリ                   | Spec ID                                              | 文書                                              |
| -------------------------- | ---------------------------------------------------- | ------------------------------------------------- |
| **標準**                   | `iso32000-2`, `iso32000-2-2020`, `pdf17`, `pdf17old` | ISO 32000-2 (PDF 2.0), ISO 32000-1 (PDF 1.7)      |
| **技術仕様**               | `ts32001` – `ts32005`                                | ハッシュ、電子署名、AES-GCM、整合性保護、名前空間 |
| **PDF/UA**                 | `pdfua1`, `pdfua2`                                   | アクセシビリティ (ISO 14289-1, 14289-2)           |
| **ガイド**                 | `tagged-bpg`, `wtpdf`, `declarations`                | Tagged PDF、Well-Tagged PDF、Declarations         |
| **アプリケーションノート** | `an001` – `an003`                                    | BPC、Associated Files、Object Metadata            |

## ディレクトリ構造

```
src/
├── index.ts              # エントリポイント: stdio の MCP サーバー、またはキャッシュ CLI
├── cli.ts                # --build-cache / --clear-cache / --cache-info
├── config.ts             # 設定 & 仕様パターン定義
├── errors.ts             # エラー階層（PDFSpecError → サブクラス）
├── services/
│   ├── pdf-registry.ts       # PDF ファイル自動検出
│   ├── pdf-loader.ts         # LRU キャッシュ付き PDF ローダー
│   ├── pdf-service.ts        # オーケストレーション層
│   ├── index-store.ts        # 検索 / 要件索引のディスクキャッシュ
│   ├── compare-service.ts    # バージョン比較
│   ├── outline-resolver.ts   # セクションインデックス構築
│   ├── content-extractor.ts  # 構造化コンテンツ抽出
│   ├── search-index.ts       # 全文検索インデックス
│   ├── requirement-extractor.ts
│   └── definition-extractor.ts
├── tools/
│   ├── definitions.ts    # MCP ツールスキーマ
│   └── handlers.ts       # ツール実装
├── types/
│   └── index.ts          # 共有型定義
└── utils/
    ├── concurrency.ts    # mapConcurrent（制限付き並行 Promise.all）
    ├── text.ts           # テキスト正規化
    ├── cache.ts          # LRU キャッシュ
    ├── file-hash.ts      # PDF の SHA-256（索引キャッシュのキー）
    ├── validation.ts     # 入力バリデーション
    └── logger.ts         # 構造化ロガー
```

## 開発

```bash
git clone https://github.com/shuji-bonji/pdf-spec-mcp.git
cd pdf-spec-mcp
npm install
npm run build

# ユニットテスト
npm run test

# E2Eテスト（./pdf-spec/ に PDF ファイルが必要）
npm run test:e2e

# Lint & フォーマット
npm run lint
npm run format:check
```

## ライセンス

[MIT](LICENSE)
