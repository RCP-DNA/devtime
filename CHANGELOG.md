# Changelog

このプロジェクトの主な変更履歴です。

フォーマットは [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/)、バージョニングは [SemVer](https://semver.org/lang/ja/) に準拠します。

## [Unreleased]

### Changed
- DevTime の npm メタデータ、提供ツール一覧、npm 配布範囲の説明を整理。
- スコープ付きパッケージの公開設定を `publishConfig.access=public` として明示。
- SDK 1.26.0 を維持したまま、lockfile の推移依存を更新し、production dependency の監査結果を 0 vulnerabilities に改善。

## [0.2.0] - 2026-02-08

### Added
- `tests/timezone.test.mjs` を追加し、JST/UTC/非整数オフセット（`+05:30`, `+05:45`）および `America/New_York` の DST 境界を検証。
- `src/timezone.ts` を追加し、タイムゾーン解決・検証・フォーマット処理をモジュール化。
- `npm test` スクリプトを追加（`npm run build && node --test tests/*.test.mjs`）。

### Changed
- パッケージ名を `@rcp-dna/devtime` に変更（npm publish 向け）。
- `bin/devtime.js` を CLI エントリポイントとして追加。
- `get_datetime` の `format=iso` を、UTC固定 (`...Z`) ではなくオフセット付き ISO8601（例: `2026-02-08T13:06:53+09:00`）へ変更。
- `get_now` の返却形式を UTC ISO (`...Z`) から JST 固定の ISO8601+TZ へ変更。
- `README.md` を更新し、現行のタイムゾーン仕様と互換性注意事項を明記。
- サーバーバージョンを `0.2.0` に更新。

### Fixed
- `Intl` の `timeZoneName: shortOffset` に依存するオフセット抽出を廃止し、実行環境差による不安定性を低減。
- オフセット抽出失敗時に `+00:00` へ黙ってフォールバックする挙動を廃止し、誤時刻のサイレント混入リスクを解消。

### Breaking Changes
- 既存クライアントが UTC 前提 (`...Z`) で `get_now` / `get_datetime(format=iso)` を解釈している場合、挙動が変わります。

### Migration
- UTC が必要な場合は `get_datetime` に `timezone: "UTC"` を指定。
- エポック秒が必要な場合は `format: "unix"` を指定。

## [0.1.0] - 2026-02-07

### Added
- 初期リリース。
- `get_datetime` / `get_now` ツールを提供する stdio MCP サーバーを実装。
