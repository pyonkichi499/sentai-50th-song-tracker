# Firebase Emulator（Firestore / Auth / UI）をホストに Java を入れずに動かすためのイメージ
FROM node:24-trixie-slim

ARG FIREBASE_TOOLS_VERSION=15.37.0

RUN apt-get update \
  && apt-get install -y --no-install-recommends openjdk-21-jre-headless \
  && rm -rf /var/lib/apt/lists/*

# ホストの UID で実行しても書き込めるよう、HOME（firebase-tools の設定・キャッシュ置き場）を全員に開放する
ENV HOME=/opt/firebase-home
RUN mkdir -p "$HOME" \
  && npm install -g "firebase-tools@${FIREBASE_TOOLS_VERSION}" \
  && firebase setup:emulators:firestore \
  && firebase setup:emulators:ui \
  && chmod -R a+rwX "$HOME"

COPY entrypoint.sh /usr/local/bin/firebase-emulator-entrypoint
WORKDIR /workspace
ENTRYPOINT ["firebase-emulator-entrypoint"]
