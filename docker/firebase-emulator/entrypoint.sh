#!/bin/sh
set -eu

PROJECT_ID="${FIREBASE_PROJECT_ID:-demo-sentai}"
DATA_DIR="${EMULATOR_DATA_DIR:-.emulator-data}"

case "$PROJECT_ID" in
  demo-*) ;;
  *)
    echo "FIREBASE_PROJECT_ID は demo- で始まる必要があります（現在: $PROJECT_ID）" >&2
    exit 1
    ;;
esac

# 前回の保存データがあれば読み込む（無い状態で --import を付けると起動に失敗する）
if [ -f "$DATA_DIR/firebase-export-metadata.json" ]; then
  echo "保存済みデータを読み込みます: $DATA_DIR"
  set -- --import="$DATA_DIR" "$@"
else
  echo "保存済みデータが無いため、空の状態で起動します"
fi

# exec で PID を引き継ぎ、docker stop の SIGTERM を firebase に届けて終了時の保存を行わせる
exec firebase emulators:start \
  --project "$PROJECT_ID" \
  --only firestore,auth \
  --export-on-exit="$DATA_DIR" \
  "$@"
