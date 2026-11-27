export const SUNG_STATE_KEYS = ['sung', 'sungAt', 'sungBy']

// Firestore REST API のレスポンス（documents 一覧）から歌唱状況だけを取り出す
export function sungStatesFromRestBackup(json) {
  if (!Array.isArray(json?.documents)) {
    throw new Error('バックアップに documents がありません。Firestore REST のレスポンスか確認してください。')
  }
  if (json.nextPageToken) {
    throw new Error('バックアップに続きのページがあります（nextPageToken）。全件取得できていません。')
  }

  return json.documents.map((document) => {
    const fields = document.fields ?? {}
    return {
      id: document.name.split('/').pop(),
      sung: fields.sung?.booleanValue === true,
      sungAt: fields.sungAt?.stringValue ?? null,
      sungBy: (fields.sungBy?.arrayValue?.values ?? [])
        .map((value) => value.stringValue)
        .filter(Boolean),
    }
  })
}

// 本番へ誤って書き込まないよう、demo- プロジェクトの Emulator 以外は拒否する
export function assertEmulatorTarget({ projectId, emulatorHost }) {
  if (!emulatorHost) {
    throw new Error('FIRESTORE_EMULATOR_HOST が未設定です。Emulator 以外には書き込みません。')
  }
  if (!projectId?.startsWith('demo-')) {
    throw new Error(
      `FIREBASE_PROJECT_ID は demo- で始まる必要があります（現在: ${projectId ?? '未設定'}）。`,
    )
  }
}

export const PRODUCTION_PROJECT_ID = 'sentai-50th-song-tracker'

// 復元先の検査。local は demo- の Emulator のみ、prod は本番プロジェクトのみ（Emulator 設定が残っていたら拒否）
export function assertRestoreTarget({ target, projectId, emulatorHost }) {
  if (target === 'local') {
    assertEmulatorTarget({ projectId, emulatorHost })
    return
  }
  if (target === 'prod') {
    if (emulatorHost) {
      throw new Error('--target=prod では FIRESTORE_EMULATOR_HOST を設定しないでください。')
    }
    if (projectId !== PRODUCTION_PROJECT_ID) {
      throw new Error(
        `--target=prod の FIREBASE_PROJECT_ID は ${PRODUCTION_PROJECT_ID} である必要があります（現在: ${projectId ?? '未設定'}）。`,
      )
    }
    return
  }
  throw new Error(`--target は local か prod を指定してください（現在: ${target}）。`)
}

export function pickSungState(data) {
  return {
    sung: data?.sung === true,
    sungAt: data?.sungAt ?? null,
    sungBy: Array.isArray(data?.sungBy) ? data.sungBy : [],
  }
}

export function isSameSungState(a, b) {
  return JSON.stringify(pickSungState(a)) === JSON.stringify(pickSungState(b))
}
