# 歌唱状況のバックアップと復元手順

本番 Firestore から「どの曲を歌ったか」（`sung` / `sungAt` / `sungBy`）をバックアップし、
ローカルの空の Emulator に復元して確認する手順です。緊急時に本番へ復元する手順も最後に載せています。

- バックアップは本番を**読み取るだけ**。書き込みは一切行わない
- 復元の確認はローカル Emulator のみ。Firebase プロジェクトの新規作成は不要
- 曲名・戦隊などの情報はリポジトリの `data/songs.json` をそのまま投入し、歌唱状況だけをバックアップから戻す（CSV の修正・変換は不要）

## 前提

- Node.js と Docker（Docker Compose）
- Firebase CLI と Java はホストに不要（Emulator は Docker コンテナ内で動く）

```bash
npm ci
```

## 1. 本番からバックアップを取る（読み取りのみ）

```bash
OUT=backups/prod-$(TZ=Asia/Tokyo date +%Y%m%d-%H%M%S) && mkdir -p "$OUT"
curl -sSgf 'https://firestore.googleapis.com/v1/projects/sentai-50th-song-tracker/databases/(default)/documents/songs?pageSize=300' \
  -o "$OUT/songs.json"
```

確認:

```bash
node -e 'const d=require(`./${process.argv[1]}/songs.json`); console.log("曲", d.documents.length, "歌唱済み", d.documents.filter(x=>x.fields.sung?.booleanValue).length, d.nextPageToken ? "※続きページあり" : "")' "$OUT"
```

- `曲 137` と、アプリ画面の進捗と同じ歌唱済み件数が出れば OK
- `※続きページあり` と出たら全件取れていない（曲が 300 件を超えた場合）
- `backups/` は匿名 UID を含むため `.gitignore` 済み。コミットしない
- PC の故障に備え、PC の外（クラウドストレージなど）にもコピーを置く

## 2. ローカルに空の環境を作る

### 2-1. Emulator を起動する

```bash
npm run emulator:docker:start
```

- 初回はイメージのビルドで数分かかる。2回目以降は数秒
- 起動完了の確認: `docker compose logs -f` で `All emulators ready!` が出れば OK（Ctrl+C でログ表示だけ終了）
- プロジェクト ID は `demo-sentai` 固定。`demo-` で始まる ID は Firebase 上に存在しなくてよく、本物のプロジェクトには絶対に接続しない

停止と再開:

```bash
npm run emulator:docker:stop   # 停止。データは .emulator-data/ に保存される
npm run emulator:docker:start  # .emulator-data/ があれば前回の状態から再開
```

空からやり直したいときは、停止してから `.emulator-data/` を削除して起動する。

### 2-2. 曲を投入する

```bash
npm run firestore:seed:local
```

この時点では全曲が未歌唱。

## 3. 歌唱状況を復元する

```bash
# 変更内容の確認だけ（書き込みなし）
npm run restore:sung:local -- "$OUT/songs.json" --dry-run

# 復元
npm run restore:sung:local -- "$OUT/songs.json"
```

`$OUT` は手順1で設定したもの。別のターミナルで実行する場合は、バックアップのパスを直接指定する。

`scripts/restore-sung-state.mjs` の動き:

- `--target=local`（既定）は、`FIRESTORE_EMULATOR_HOST` が未設定、または `FIREBASE_PROJECT_ID` が `demo-` で始まらない場合は**何もせず終了**する
- 曲 ID で照合し、バックアップと異なる曲の `sung` / `sungAt` / `sungBy` だけを上書きする（変更される曲は一覧表示される）
- バックアップにあって復元先に無い曲は警告を出してスキップする（通常は発生しない）
- 書き込み後に読み直し、対象の全件がバックアップと一致するか確認する

成功時の出力例:

```text
[restore] target=local (demo-sentai) backup=137 current=137 対象=137（歌唱済み 98） 変更=98
  series_1_op_1「進め！ゴレンジャー」: 未歌唱 → 歌唱済み(2026-02-21T...)
  ...
[restore] 完了: 98 件を更新し、対象 137 件すべての一致を確認（歌唱済み 98/137）
```

## 4. 確認

- スクリプトの `歌唱済み` 件数が、手順1の件数と一致すること
- 警告（スキップ・変更しない曲）が出ていないこと
- もう一度 `--dry-run` を実行し、`変更=0` になること
- Emulator UI（http://localhost:4000/firestore）で `songs` の中身を見られる

### 任意: アプリ画面で確認する

```bash
npm run local:start
```

http://localhost:5173 を開き、「全体進捗」が手順1の件数（例: 98 / 137）になっていれば OK。
接続先は `.env.development`（`demo-sentai` の Emulator）で決まるため、追加の設定は不要。

## 5. 緊急時: 本番へ復元する

本番の歌唱状況が消えた・壊れたときに、バックアップ時点の状態へ戻す手順。**通常は使わない。**

前提:

- Google の認証情報（例: `gcloud auth application-default login`、またはサービスアカウント鍵を `GOOGLE_APPLICATION_CREDENTIALS` で指定）
- 実行前に、壊れた状態の本番もバックアップしておく（手順1。後から調査・やり直しができるように）

### 5-1. 曲そのものが消えている場合だけ: 曲を再投入する

```bash
npm run firestore:seed:prod:dry-run   # 作成件数を確認
npm run firestore:seed:prod
```

曲が残っている場合はこの手順は不要（歌唱状況は保持されるので、実行しても害はない）。

### 5-2. 歌唱状況を復元する

```bash
# 変更内容の確認だけ（本番を読むだけ）
npm run restore:sung:prod -- backups/prod-XXXX/songs.json --dry-run

# 復元（プロジェクト ID の入力を求められる）
npm run restore:sung:prod -- backups/prod-XXXX/songs.json
```

`--target=prod` の安全装置:

- `FIREBASE_PROJECT_ID` が `sentai-50th-song-tracker` 以外、または `FIRESTORE_EMULATOR_HOST` が設定されていると**何もせず終了**する
- 書き込み前に変更される曲を一覧表示し、プロジェクト ID を手入力しないと書き込まない（端末からの実行のみ）
- バックアップと異なる曲だけを書き換え、書き込み後に全件の一致を確認する

注意:

- バックアップ以降に付けたチェックは、バックアップ時点の状態に戻る（消える）
- この手順は本番で実行したことがない。dry-run の内容をよく確認してから実行する

## 制約

- `sungAt` は「最後にチェックを入れた時刻」。チェックを外した・付け直した履歴は残っていない
- `sungBy` は匿名ログインの UID。誰が歌ったかではなく、どの端末で操作したかしか分からない

## 推奨タイミング

- 歌唱会の前日（`release` や `deploy:data:prod` で本番に反映する前は必ず）
- 歌唱会の終了直後
