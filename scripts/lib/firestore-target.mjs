// Admin SDK で書き込むスクリプトの接続先検査。
// demo- で始まる ID は Emulator 専用、それ以外は本物の Firebase プロジェクトとして扱い、取り違えを拒否する。
export function assertSeedTarget({ projectId, emulatorHost }) {
  if (!projectId || !/^[a-z0-9-]+$/.test(projectId)) {
    throw new Error(`FIREBASE_PROJECT_ID が不正です（現在: ${projectId ?? '未設定'}）。`)
  }
  if (projectId.startsWith('demo-') && !emulatorHost) {
    throw new Error(`${projectId} は Emulator 専用です。FIRESTORE_EMULATOR_HOST を設定してください。`)
  }
  if (!projectId.startsWith('demo-') && emulatorHost) {
    throw new Error(
      `FIRESTORE_EMULATOR_HOST が設定されていますが、${projectId} は demo- で始まりません。接続先を確認してください。`,
    )
  }
}
