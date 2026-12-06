# DevTime アーキテクチャ（境界と全体像）

> 作成: 2026-06-25 / 対象リポジトリ: `devtime`（npm 公開名は `@rcp-dna/devtime`）
>
> このドキュメントは、DevTime（このリポジトリ）と「政府リポジトリ」（`my-first-repo`）の
> **責務境界**を明文化し、今後の機能拡張がどちらに属するかを迷わず判断できるようにするための
> 上位ドキュメントです。実装の詳細仕様は各 Phase の設計書に委ねます。

---

## 1. 一行で言うと

- **DevTime（このリポジトリ）= 開発の「履歴 OS」**。時刻・タスク実績・タイムライン・サマリー表示・将来の逆引きを提供する**プロダクト**。
- **政府リポジトリ（`my-first-repo`）= 「配布ポリシー」**。Project Rules・Skill・hooks・テンプレートを各プロジェクトへ配り、**DevTime の使い方を規定する消費者**。

DevTime は「機能を持つソフトウェア」、政府は「そのソフトの使い方とルールを配る仕組み」。
**機能の実体は DevTime に、運用ルールと配布は政府に**置く。これが大原則。

---

## 2. なぜ分けるか（背景）

セッションサマリー機能は当初 `my-first-repo` 内のシェルスクリプト＋ルールとして始まったが、

- タイムライン解析、サマリー生成、VS Code 拡張による自動表示、将来の逆引き（スレッド特定）やクラウド同期…と
  **アプリケーションとしての性質**が強くなった。
- これらは「配布されるルール」ではなく「動作するプロダクト」であり、独立したバージョン管理・テスト・公開ライフサイクルを持つべき。

したがって、**プロダクトの本体は DevTime に集約**し、政府はそれを**前提にしたルールと薄いインストーラだけ**を配る形へ移行する。

---

## 3. 責務境界（早見表）

| 関心事 | DevTime（devtime） | 政府（my-first-repo） |
|---|---|---|
| 現在時刻の取得 | ✅ `get_datetime` / `get_now` | 参照のみ（ルールで利用を規定） |
| 応答タイムスタンプ検証 | ✅ `verify_timestamp_display` | 参照のみ |
| タスク実績ログ（開始/終了/実測） | ✅ Phase 1: `task_start` / `task_finish` | ルールで「呼べ」と規定 |
| timeline.md への追記 | ✅ Phase 1: `timeline_append` | フォーマット規定・記録義務をルール化 |
| セッションサマリー生成・表示 | ✅ DevTime 側に正本実装を置く。Process 2 では interface 固定、Process 3 で政府導線へ切替 | 配布と「いつ表示するか」の規定 |
| 逆引き（スレッド特定・リンク） | ✅ Phase C で設計・実装 | 要件参照のみ |
| クラウド同期・ダッシュボード | ✅ 将来 | 要件参照のみ |
| Project Rules / Skill / hooks | — | ✅ 正本・配布 |
| pin 方針・フォールバック規定 | 仕様提供 | ✅ `docs/design/devtime-integration.md` で運用化 |

**判断基準**: 「動作するコード／状態を持つか？」が Yes なら DevTime、「ルール・配布・運用規定か？」が Yes なら政府。

---

## 4. 現状（2026-06 時点）

DevTime はもはや「日時 MCP だけ」ではなく、Phase 1a の履歴 OS 最小核と、
Process 2 の session summary 正本 artifacts まで持つ段階ですわ。現時点の主な提供物:

- MCP tools: `get_datetime` / `get_now` / `verify_timestamp_display`
- MCP tools: `task_start` / `task_finish` / `timeline_append`
- CLI artifact: `scripts/generate-session-summary.sh`
- 表示 artifact: `.vscode/extensions/session-summary-display/`

**進行中の別作業**: `devtime` → `@rcp-dna/devtime` への改名と npm 0.2.0 publish
（`docs/devtime-0.2.0-publish手順.md`）。これは**パッケージング作業**であり、
下記 Phase 1 以降の**機能拡張とは別レーン**。Phase 1 実装に入る前に、この publish 作業を
コミット・着地させてから取りかかること（関心の混在を避ける）。

---

## 5. ロードマップ（Phase）

```
[現在] datetime MCP 0.2.0
   │  ├─ (進行中) @rcp-dna/devtime へ改名・npm publish ← パッケージング
   ▼
Phase 1  履歴 OS の中核
   ├─ task_start / task_finish（実績ログ）
   ├─ timeline_append（timeline.md への追記）
   └─ 受入: my-first-repo のルール/skill/hooks が DevTime 前提に更新
   ▼
Phase B  セッションサマリーの移設
   ├─ generate-session-summary 相当を「timeline の読み取りビュー」として DevTime 側で正本化
   ├─ session-summary-display 拡張の本体を DevTime 管理に固定
   └─ Process 3 で my-first-repo がこの interface を呼ぶ薄い導線へ切替
   ▼
Phase C  逆引き・リンク
   ├─ timeline エントリ ↔ 会話スレッド（Composer ID / thread_id）の対応
   └─ 可能なら timeline からワンクリックでスレッドを開く
   ▼
将来     クラウド同期・横断ダッシュボード（Supabase 等）
```

Phase 1 の詳細要件は政府リポジトリの
`docs/project/devtime-phase1-requirements-spec.md` を入力とし、本リポジトリの
`docs/phase1-landing-plan.md` で着地タスクに落とす。

---

## 6. コンポーネント関係図

```
┌──────────────────────────────────────────────┐
│ DevTime (@rcp-dna/devtime) — 履歴 OS          │
│                                              │
│  MCP tools:                                   │
│   get_datetime / get_now / verify_*           │
│   task_start / task_finish (Phase 1)          │
│   timeline_append (Phase 1)                   │
│                                              │
│  状態/出力:                                    │
│   - 実績ログ（1タスク1レコード, 直近1年）        │
│   - <workspace>/docs/project/timeline.md      │
│                                              │
│  表示（Phase B 以降）:                          │
│   - session-summary 生成（timeline の読取ビュー）│
│   - VS Code 拡張（自動タブ表示）                 │
└───────────────▲──────────────────────────────┘
                │ npx @rcp-dna/devtime（mcp.json で pin）
                │ ルールが「呼べ／記録せよ」を規定
┌───────────────┴──────────────────────────────┐
│ 政府 (my-first-repo) — 配布ポリシー             │
│   .cursor/rules/*.mdc（01-response-format 等）  │
│   .cursor/skills/ , hooks                      │
│   templates/（配布物）                          │
│   docs/design/devtime-integration.md           │
└──────────────────────────────────────────────┘
```

---

## 7. やらないこと（このリポジトリのスコープ外）

- 政府の Project Rules 本文をここで書き換えない（正本は my-first-repo）。
- 認証情報・サーバー接続情報を持たない（DevTime はローカル MCP）。
- 配布スクリプト（apply-overlay / init-project）の正本はここに置かない。

---

## 8. 関連ドキュメント

- 本リポジトリ: `docs/phase1-landing-plan.md`（Phase 1 着地タスク）
- 本リポジトリ: `docs/devtime-0.2.0-publish手順.md`（改名・publish）
- 本リポジトリ: `docs/project/session-summary-automation-handoff.md`（Process 4 後の政府側 follow-up）
- 政府: `docs/project/devtime-phase1-requirements-spec.md`（Phase 1 要件）
- 政府: `docs/design/devtime-integration.md`（pin / フォールバック / overlay 役割）
- 政府: `docs/design/session-summary-migration-plan.md`（移設計画）

## 9. Phase B の DevTime 側 interface（Process 3 へ渡す契約）

- **サマリー生成の正本コマンド**: `scripts/generate-session-summary.sh`
  - `--manual`: `.project-state/last-session-summary.md` を更新し、標準出力にも表示
  - `--refresh`: `.project-state/last-session-summary.md` のみ更新。ウォーターマークは進めない
  - 引数なし + stdin pipe: `sessionStart` 用。`additional_context` JSON を返し、ウォーターマークを更新
- **表示互換の正本ファイル**: `.project-state/last-session-summary.md`
- **ウォーターマーク**: `.project-state/last-summary-at.txt`
- **拡張本体の canonical source**: `.vscode/extensions/session-summary-display/`
- **Cursor ユーザー拡張への配置コマンド**: `scripts/install-session-summary-cursor-extension.sh [source_dir]`

この契約を `my-first-repo` の `Process 3` が受け取り、配布導線へ落とし込む。DevTime 側は
ここで機能正本を持ち、政府側は導線と運用規定を持つ。
