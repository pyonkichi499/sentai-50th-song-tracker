# Sentai 50th Song Tracker

スーパー戦隊の OP/ED 歌唱状況を管理するアプリです。

## 構成（Firebase 完結）
- フロント: Vite + React
- 認証: Firebase Auth（匿名認証）
- データ: Cloud Firestore
- 配信: Firebase Hosting
- 原本データ: `data/戦隊カラオケリスト.csv`（唯一のソース）

開発時のFirestoreはローカルEmulatorのみを使用し、本物のFirestoreは本番用のみを使用します。

`VITE_DATA_SOURCE` のデフォルトは `firestore` です。

## 主な機能
- 曲の歌唱チェック（リアルタイム同期）
- 戦隊別グループ表示 / 一覧表示
- フィルタ（歌唱状態 / OP・ED / 検索）
- 並び順切り替え（戦隊順 / 更新順）

## セットアップ
```bash
npm ci
```

### 接続先の設定（Vite のモードごとの .env ファイル）
| 用途 | コマンド | 設定ファイル | 接続先 |
|---|---|---|---|
| ローカル開発 | `npm run start` | `.env.development`（コミット済み・ダミー値） | 手元の Emulator（`demo-sentai`） |
| 開発用クラウド | `npm run start:dev` | `.env.dev.local`（`.env.dev.example` から作成） | `sentai-50th-song-tracker-dev` |
| 本番ビルド | `npm run build` | `.env.production.local`（`.env.example` から作成） | `sentai-50th-song-tracker` |

- ローカル開発は追加の設定なしで動く
- 本番ビルドは、`.env.production.local` が無い・プロジェクト ID が本番以外・Emulator 向けのいずれかなら失敗する（`vite.config.js` で検査）
- App Check を使う場合は `.env.production.local` に `VITE_RECAPTCHA_V3_SITE_KEY` も設定する

`.env.production.local` は、Firebase コンソールの `firebaseConfig` をファイルに貼って変換しても作れます（App Check のキーは手で追記）。

```bash
# 例: firebase-config.txt にコンソール出力を貼る
npm run firebase:config:to-env -- firebase-config.txt
```

## ローカル起動（Emulator）
```bash
# Firestore/Auth Emulator を起動（Docker 版。ホストに Java・Firebase CLI 不要）
npm run emulator:docker:start
# ホストに Firebase CLI と Java がある場合は、別ターミナルで npm run emulator:start でもよい

# 曲を投入（初回、またはデータを空からやり直したとき）
npm run firestore:seed:local

# フロント起動（LAN公開: --host） → http://localhost:5173
npm run local:start
```

ローカルは Emulator 専用のプロジェクト ID `demo-sentai` を使うため、本番 Firestore へは接続・書き込みしません。
Emulator UI は http://localhost:4000 で開けます。Docker 版は `npm run emulator:docker:stop` で停止し、データは `.emulator-data/` に保存されます。

CSV更新後の反映まで含めてローカル起動する場合:
```bash
# Emulator を起動済みの状態で実行
npm run local:start:fresh
```

## 更新時の実行コマンド早見表
- `npm run start`
  - ローカル起動（Emulator接続）

- `npm run start:fresh`
  - CSV反映 + Emulator反映 + ローカル起動（やり直し用）
  - `data/reading-tasks.json` がある場合は読み補正も自動再適用

- `npm run release`
  - 検証（lint / テスト / 本番ビルド / データチェック）+ Hosting/Rules デプロイ（**画面のみ。データは同期しない**）

- `npm run deploy:app:dev`
  - 開発用プロジェクト（`.firebaserc` の `dev`）の Hosting に画面をデプロイ（`.env.dev.local` でビルド。**データ・ルールは触らない**）

- `npm run deploy:data:prod`
  - データチェック + 本番 Firestore 同期（**データのみ**）
  - コミット済みの `data/songs.json` をそのまま使う（CSV からの再変換はしない）
  - 実行前に本番のバックアップを取る（`docs/backup-and-restore.md`）

詳細運用が必要なときだけ、以下の個別コマンドを使ってください。
`emulator:start`, `local:prepare`, `check:all`, `deploy:app:prod`, `data:readings:extract`, `data:readings:apply`

## バックアップと復元
本番の歌唱状況のバックアップ、ローカルでの復元確認、緊急時の本番への復元は `docs/backup-and-restore.md` を参照。

## Firestore 初期データ投入
```bash
# 原本CSV -> data/songs.json
npm run data:convert:official

# データ検証（重複ID・IDのずれチェック）
npm run data:check

# ローカルEmulatorに投入（開発用）
npm run firestore:seed:local

# 本番Firestoreに投入（本番反映）
npm run firestore:seed:prod

# 差分確認のみ（書き込みなし）
npm run firestore:seed:local:dry-run
npm run firestore:seed:prod:dry-run
```

`firestore:seed:*` は同期モードです。原本データに存在しない `songs` ドキュメントは削除されます。
同時に `series` コレクションも同期され、原本にない戦隊ドキュメントは削除されます。
既存曲の `sung / sungAt / sungBy` は保持され、新規曲のみ初期値で作成されます。
`*:dry-run` は作成/更新/削除件数だけ表示し、Firestoreは更新しません。

### 曲の追加・削除時の注意（ID のずれ）
曲 ID（例: `series_24_ed_2`）は「同じ戦隊・同じ種類（OP/ED）の中で何番目か」から作られ、歌唱状況はこの ID に紐づきます。
CSV の途中に曲を挿入すると後続の ID がずれ、歌唱状況が別の曲に付け替わるため、**新しい曲は同じ戦隊・同じ種類の最後に追加**してください。

誤りを防ぐため、次の2段階で検査します。
- `npm run data:check`: コミット済み（HEAD）の `data/songs.json` と比べ、既存 ID の戦隊番号・種類・曲名が変わっていれば失敗
- `firestore:seed:*`: 書き込む前に Firestore の既存データと比べ、既存 ID の曲が変わる・歌唱済みの曲が削除される場合は何も書かずに中止

曲名の誤字修正や曲の削除など、意図した変更の場合は ID を明示して許可します。

```bash
npm run data:check -- --allow-change=series_24_ed_2
npm run firestore:seed:prod -- --allow-change=series_24_ed_2
npm run firestore:seed:prod -- --allow-delete=series_24_ed_5
```

同期スクリプトは接続先も検査し、`demo-` で始まる ID は Emulator（`FIRESTORE_EMULATOR_HOST` あり）でのみ、それ以外の ID は Emulator 指定なしでのみ実行できます。

### Firestore データ構造
- `songs/{songId}`
  - 例: `series_49_op_1`
  - 主な固定メタ: `seriesId`, `seriesNumber`, `seriesName`, `seriesType`, `eraBucket`, `songTitle`, `songType`, `songNumber`, `variant`, `artist`
  - 更新可能: `sung`, `sungAt`, `sungBy`
- `series/{seriesId}`
  - 例: `series_49`
  - フィールド: `seriesNumber`, `seriesName`, `seriesType`, `eraBucket`

`seriesType` と `eraBucket` は以下で管理します。
- 本編: `seriesType=main`
- 番外: `seriesType=extra`
- 区分:
  - `showa` (1-12)
  - `heisei_20c` (13-24)
  - `heisei_21c` (25-42)
  - `reiwa` (43-49)
  - `extra` (50-56)

新しい戦隊番号を追加するときは `scripts/lib/series-meta.mjs` の範囲も更新する（範囲外は `unknown` となり、画面では「未分類」になる）。

### 読み補正フロー（任意）
1. `npm run data:readings:extract`
2. `data/reading-tasks.prompt.txt` を外部AIへ渡し、`data/reading-tasks.json` の `proposed` を補正
3. `npm run data:readings:apply`
4. `npm run data:check`
5. `npm run deploy:data:prod`

サービスアカウント鍵を使う場合は、追加で `GOOGLE_APPLICATION_CREDENTIALS` を指定できます。

## ルール
`firestore.rules`
- `read`: 誰でも可
- `update`: 認証済みユーザーのみ、`sung/sungAt/sungBy` のみ更新可
- `create/delete`: 禁止

## デプロイ
```bash
# .env.production.local を用意したうえで
npm run release
```

## 補足
- Firebase の「プロジェクト名」と「プロジェクトID」は別です。
- 実際に設定やCLIで使うのはプロジェクトIDです。
- サンプル曲データはフロントに同梱していません（デプロイ対象外）。
