---
created: 2026-06-08 22:30:00
created_by:
  agent_kind: claude-code
  display_name: Laudie
  model: claude-sonnet-4-6
updated: 2026-10-14 14:14:44
updated_by:
  agent_kind: codex
  display_name: Dixie
  model: gpt-5
document_edit_history:
  - at: 2026-10-14 14:14:44
    agent_kind: codex
    display_name: Codex
    model: GPT-6
    note: 不正時刻行と季節時差への対応を追記
  - at: 2026-10-14 13:38:13
    agent_kind: codex
    display_name: Codex
    model: GPT-6
    note: 読取専用previewとClaude開始hookを追記
  - at: 2026-07-02 00:53:50
    agent_kind: codex
    display_name: Dixie
    model: gpt-5
  - at: 2026-06-28 00:30:15
    agent_kind: codex
    display_name: Dixie
    model: gpt-5
  - at: 2026-06-27 07:00:48
    agent_kind: codex
    display_name: Dixie
    model: gpt-5
  - at: 2026-06-08 22:30:00
    agent_kind: claude-code
    display_name: Laudie
    model: claude-sonnet-4-6
  - at: 2026-06-16 10:21:47
    agent_kind: codex
    display_name: Dixie
    model: gpt-5
  - at: 2026-06-22 20:12:00
    agent_kind: cursor
    display_name: Sol
    model: composer-2.5-fast
  - at: 2026-06-26 10:25:51
    agent_kind: cursor
    display_name: Sol
    model: claude-opus-4-8
  - at: 2026-06-26 23:15:57
    agent_kind: codex
    display_name: Dixie
    model: gpt-5
---
# セッションサマリー生成システム

## 責務境界（三層構造）

本ドキュメントは、政府リポジトリにおける**配布・運用導線**を説明する。セッションサマリーの**機能開発・保守の正本は DevTime**（`devtime` / `@rcp-dna/devtime`）。政府は「いつ・どう使わせるか」の規定と配布パッケージを管理し、配布先は配布済みファイル・拡張・MCP 設定だけで自己完結して動く。Process 3 で配布先の作業コピー非依存を確立し、Process 4 で正本宣言を最終整理した。

| 参照 | 内容 |
|---|---|
| `docs/design/session-summary-migration-plan.md` | 移設計画・段階手順・撤去ガードレール（政府リポのみ） |
| `docs/design/devtime-integration.md` | pin / フォールバック / overlay の役割（政府リポのみ） |
| devtime `docs/architecture.md` | DevTime = 履歴 OS / 政府 = 配布ポリシーの境界 |

## 概要

プロジェクトを開いた時点で「前回何をやっていたか」をエージェントに自動注入するシステム。`sessionStart` フックで `timeline.md` の差分エントリを抽出し、`additional_context` として注入する。

手動実行（`--manual`）にも対応しており、閉じる前や任意のタイミングで、その時点までの作業内容をコンソールに表示できる。

## 開始時の直近作業表示

`./scripts/generate-session-summary.sh --preview` は timeline から時刻順の直近5件を表示する読取専用の入口で、ウォーターマークも `.project-state/` も更新しない。AGENTS/CLAUDE の開始手順ではこの正規CLIから直近のタスク名を最大3件だけ簡潔に示す。Cursor は `sessionStart` の `additional_context`、Claude Code は共有 `.claude/settings.json` の `SessionStart` hook から同じCLIを呼ぶ。失敗しても開始や回答を止めない。

## 構成ファイル

| パス | 役割 |
|------|------|
| `scripts/session-summary-timeline.py` | 日付・分秒・UTC/JST/offset と日付ごとのローカル時差を解釈し、不正時刻行だけを除外する timeline 抽出器 |
| `scripts/claude-session-start-summary.sh` | Claude Code の SessionStart hook 入口 |
| `scripts/generate-session-summary.sh` | 配布先自己完結の互換 CLI（同梱成果物）。`DEVTIME_*` 明示時のみ DevTime へ override 委譲 |
| `.cursor/hooks.json` | sessionStart フックで本スクリプトを呼ぶ設定（`.cursor/hooks.json.example` からコピーして使用） |
| `.project-state/last-summary-at.txt` | ウォーターマーク（前回サマリー生成日時） |
| `.project-state/last-session-summary.md` | 最後に生成されたサマリーのテキスト |
| `.project-state/workspace-open-summary.log` | workspaceOpen 表示フックのローカルデバッグログ |

`.project-state/` ディレクトリはローカル状態のため `.gitignore` で除外されている。コミットしない。

## 共有対象と local-only actual settings

セッションサマリー自動化は、共有パッケージ標準として配布する部分と、各プロジェクト・各マシンで保持する実設定を分ける。

| 区分 | パス | 扱い |
|---|---|---|
| 共有パッケージ | `.cursor/rules/`, `.cursor/skills/`, `.agents/skills/` | エージェント横断のルール・スキルとして追跡し、overlay / init-project で配布する |
| 共有テンプレート | `.cursor/hooks.json.example`, `.claude/settings.json.example` | hook の標準形。配布時に更新し、actual file の生成・マージ元にする |
| 条件付き actual | `.cursor/hooks.json` | 絶対パス・認証情報・個人設定を含まない共通 hook なら追跡してよい。既存ファイルは overlay で上書きせず、マージ対象にする |
| 共有 actual | `.claude/settings.json` | 共通 hooks の実体として Git 追跡。既存設定は構造マージで保持する |
| local-only actual | `.claude/settings.local.json`, `.codex/`, `.project-state/` | マシン固有の権限、ローカル状態、生成物。配布正本にしない |
| 配布同梱成果物 | `scripts/generate-session-summary.sh`, `scripts/workspace-open-show-summary.sh`, `scripts/timeline-update-summary.sh` | hooks が呼ぶ互換 CLI。配布先プロジェクト内で自己完結して動く |
| 配布テンプレート | `package/templates/vscode/extensions/session-summary-display/` | ユーザー拡張へ配置するための同梱拡張。DevTime 側が開発正本、政府 package は配布コピー |

actual file にローカル絶対パス、ユーザーごとの設定、認証情報、環境依存コマンドが入る場合は、`.example` / template / generated file に分離する。配布先は、通常実行で `my-first-repo` や `devtime` の作業コピーを参照しない。

## 表示経路（人間が見るサマリー）

人間向けの表示は **ワークスペース拡張** を正とし、フック側は refresh のみ補助する。

| 経路 | トリガー | 備考 |
|------|----------|------|
| **A. ワークスペース拡張（正）** | `onStartupFinished` | `.vscode/extensions/session-summary-display` が refresh 後に `last-session-summary.md` をエディタタブで開く |
| **B. `workspaceOpen` フック（補助）** | `.cursor/hooks.json` | `scripts/workspace-open-show-summary.sh` で refresh のみ。エディタ表示は拡張に委譲 |

### A. ワークスペース拡張（人間向け表示の正）

DevTime 側の canonical source は devtime `.vscode/extensions/session-summary-display/` だが、配布先の通常実行時は devtime 作業コピーを参照しない。政府側 package template に取り込まれた完成版を配布互換として使う。`init-project.sh` / `apply-package-overlay.sh` は次を行う:

1. 参照用に `.vscode/extensions/session-summary-display/` へコピー（任意・Git 非追跡）
2. **`scripts/install-session-summary-cursor-extension.sh`** で `~/.cursor/extensions/common-package.session-summary-display-<version>` へ配置（**実際に Cursor が読み込む場所**）。このスクリプトは明示引数 / `DEVTIME_SESSION_SUMMARY_EXTENSION_DIR` / `DEVTIME_REPO` を優先し、通常経路では政府 repo・package subtree の package template、または配布先へコピー済みの `.vscode/extensions/session-summary-display/` を使う。

**重要（2026-06-23）**: `.vscode/extensions/` に置いただけでは Cursor は拡張を **自動起動しない**。「Install Workspace Extension」の手動操作が別途必要になる。配布ではユーザー拡張ディレクトリへの配置を正とする。

ワークスペース起動完了後（`onStartupFinished` + `workspaceContains:scripts/generate-session-summary.sh`）に次を行う:

1. `scripts/generate-session-summary.sh --refresh` で表示用サマリーを最新化（ウォーターマークは更新しない。**常に直近5件**）
2. `.project-state/last-session-summary.md` を `vscode.window.showTextDocument` で **エディタタブ**として開く
3. **ウィンドウ開きっぱなし時**: `docs/project/timeline.md` の変更を `FileSystemWatcher` で監視し、デバウンス後に `--refresh` と開いているタブの再読み込みを行う（編集内容をユーザーが保存したあと、フック経由で timeline が更新されれば追従する）

**なぜ拡張か（2026-06-22 更新）**: フック / `folderOpen` シェルタスクの子プロセスから `cursor -g` / `cursor -r` / IPC ソケット指定をしても、macOS + Cursor 3.8.11 では **既存ウィンドウのエディタータブが開かない** 事象が確認された（ログには `requested open` が残る）。VS Code API 経由のワークスペース拡張なら同一ウィンドウ内で確実にタブを開ける。

初回導入後は **Developer: Reload Window** が必要な場合がある。

### B. workspaceOpen フック（refresh 補助）

`workspace-open-show-summary.sh` は **refresh とログのみ**。エディタ表示は行わない（拡張へ委譲）。

このスクリプトでは `stdin` を読まない。`workspaceOpen` 実行時に標準入力が閉じない環境では、`cat > /dev/null` のような読み捨て処理がブロックし、サマリーファイルを開く処理まで到達しないため（v2.3.6 で除去済み）。

**既知の制約（2026-06-22 時点）**: macOS / Cursor 3.8.11 では Hooks ログに `Hook step requested: workspaceOpen` は出る一方、`execute for step: workspaceOpen` が一度も出ない環境がある。人間向け表示は経路 A（拡張）に依存する。

実行痕跡は `.project-state/workspace-open-summary.log` に残す。

## 動作原理

### 人間向け表示とエージェント注入の分離（2026-06-28）

| 経路 | 抽出範囲 | ウォーターマーク |
|------|----------|------------------|
| **人間向け**（`--refresh` / `--manual` / `last-session-summary.md`） | **常に直近5件**（ウォーターマーク無視） | `--refresh` のみ更新しない |
| **エージェント注入**（`sessionStart` の `additional_context`） | ウォーターマーク以降の差分（初回のみ直近10件） | 更新する |

`sessionStart` でも `last-session-summary.md` には **直近5件** を書き、エージェントへ渡す JSON だけ差分抽出を使う。これにより「何もしなかったまま開き直した」場合でも、人間向けタブが空にならない。

### フック起動時（sessionStart）

```
Cursor IDE でエージェントセッション開始
    ↓
sessionStart フック発火
    ↓
generate-session-summary.sh が stdin を読み捨て（フック入力を無視）
    ↓
last-session-summary.md を直近5件で更新（人間向け）
    ↓
ウォーターマーク（last-summary-at.txt）を読む
    ↓
timeline.md からエージェント注入用エントリを抽出
    ├── 初回（ウォーターマークなし）: 直近10件
    └── 2回目以降: ウォーターマーク日時より新しいエントリのみ
    ↓
応答形式コンテキスト + 差分サマリーを統合して JSON 化
    ↓
{"additional_context": "..."} を stdout に出力
    ↓
ウォーターマークを現在時刻で更新（JSON 出力成功後）
```

### additional_context の中身

エージェントに注入される文字列の構造：

```
【最優先】応答形式ワークフロー指示（01-response-format.mdc 準拠）

---

【前回セッション以降の作業サマリー】
# セッションサマリー
生成: YYYY-MM-DD HH:MM:SS

N件の作業記録 （前回サマリー（YYYY-MM-DD HH:MM:SS）以降）

- [YYYY-MM-DD HH:MM:SS] ...（timeline.md のエントリ）
...
```

### ウォーターマーク

`.project-state/last-summary-at.txt` に前回生成日時（`YYYY-MM-DD HH:MM:SS`）を1行だけ書く。**エージェント注入（sessionStart / --manual）の差分境界**にのみ使う。人間向け `--refresh` では参照しない。

**更新タイミング**: JSON 出力が成功した後に更新する（python3 が失敗したまま更新すると、その時間以降のエントリが永久に消失するため）。

## セットアップ

### 1. hooks.json の設定

```sh
cp .cursor/hooks.json.example .cursor/hooks.json
```

`hooks.json.example` の `sessionStart` にすでに設定が入っているため、コピーするだけでよい。

### 2. スクリプトの実行権限

```sh
chmod +x scripts/generate-session-summary.sh
```

### 3. python3 が必要

JSON 出力に `python3` を使う。macOS にはデフォルトで入っているが、未インストールの場合は `brew install python3` で導入する。

## 使い方

### 自動実行（sessionStart フック）

プロジェクトを Cursor IDE で開くと自動でサマリーが生成・注入される。操作不要。

### 手動実行

```sh
./scripts/generate-session-summary.sh --manual
```

または端末から直接実行する（stdin が端末の場合も自動で手動モードになる）。

手動実行時の動作：
- 最後に生成されたサマリーを **コンソールに表示**
- `.project-state/last-session-summary.md` に書き出し
- **ウォーターマークを更新**（次回の sessionStart からはこの時点以降の差分が対象になる）

プロジェクトを閉じる前に実行することで「今日やったことのまとめ」を残しつつ、次回起動時に重複表示されないようにできる。

## timeline.md とのリレーション

このシステムは `timeline.md` の内容に依存している。エントリが丁寧に書かれているほどサマリーの質が上がる。

エントリの抽出ロジック：
- 行頭が `- [20XX-XX-XX XX:XX:XX]` で始まる行を「エントリの開始」と判定
- 行頭がスペースで始まる行を「同エントリの継続」として結合
- それ以外の行（空行、コメント等）でエントリを区切る

## 設計上の注意点

### additional_context の競合

Cursor IDE の sessionStart フックで複数スクリプトがそれぞれ `{"additional_context": "..."}` を出力すると、後勝ちで上書きされる（マージしない）。

このため、**応答形式コンテキスト（旧 `session-start-response-format-context.sh`）とサマリーは、このスクリプト1本に統合**している。他の sessionStart フックを追加する場合は、`generate-session-summary.sh` 内で統合するか、`additional_context` 以外のキーを使うこと。

### .project-state/ はコミットしない

ウォーターマークやサマリーファイルはローカル状態であり、リポジトリに含めない。`.gitignore` で除外済み。

## 検証手順（人間向け表示）

1. **`~/.cursor/extensions/common-package.session-summary-display-<version>` が存在すること**
   無ければ: `./scripts/install-session-summary-cursor-extension.sh`（政府側）または `init-project` / `overlay` 後に再実行
2. **Cursor を完全終了して再起動**（または `Developer: Reload Window`）
3. `last-session-summary.md` のタブを **閉じる**
4. **`my-first-repo` のウィンドウ自体を閉じる**
5. **File → Open Folder** で開き直す
6. 確認:
   - エディターエリアに **`last-session-summary.md` のタブが開く**
   - `.project-state/workspace-open-summary.log` に **`session-summary-display extension activate`** と **`opened via workspace extension`** が付く

**Reload だけでは拡張が未配置のままのことがある**。初回は **Cursor 完全再起動**を推奨。

## package-only smoke test

配布先の自己完結性を確認する場合は、政府リポジトリで次を実行する。

```sh
./scripts/session-summary-package-smoke.sh
```

この smoke test は一時ディレクトリに配布先相当の最小プロジェクトを作り、次を確認する。

- `scripts/generate-session-summary.sh --manual` が `.project-state/last-session-summary.md` を生成する
- `--refresh` が出力なしで表示ファイルを更新する
- `sessionStart` 相当の stdin 経路が `additional_context` JSON を返す
- `scripts/install-session-summary-cursor-extension.sh` が no-arg で配布先 `.vscode/extensions/session-summary-display/` から一時 HOME の `~/.cursor/extensions/` へ拡張を配置する
- `scripts/install-session-summary-cursor-extension.sh [source_dir]` が明示 source override でも一時 HOME の `~/.cursor/extensions/` へ拡張を配置する
- staging した配布物に `../devtime`、固定の絶対パス参照 参照がない

これは実 IDE 起動を検証するものではない。Cursor 上のタブ表示は、上の「検証手順（人間向け表示）」で別途確認する。

## 参照

- `scripts/generate-session-summary.sh` — スクリプト本体
- `scripts/session-summary-package-smoke.sh` — 配布先自己完結性の smoke test
- `.cursor/hooks.json.example` — フック設定例
- `.cursor/rules/06-dev-log.mdc` — timeline.md 運用ルール
- `package/CHANGELOG.md` — v2.2.2（追加）・v2.2.3（バグ修正）
