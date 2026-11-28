import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assertEmulatorTarget,
  assertRestoreTarget,
  isSameSungState,
  sungStatesFromRestBackup,
} from '../scripts/lib/sung-state.mjs'

const docName = (id) => `projects/p/databases/(default)/documents/songs/${id}`

test('REST バックアップから歌唱状況だけを取り出す', () => {
  const states = sungStatesFromRestBackup({
    documents: [
      {
        name: docName('series_1_op_1'),
        fields: {
          songTitle: { stringValue: '進め！ゴレンジャー' },
          sung: { booleanValue: true },
          sungAt: { stringValue: '2026-02-21T01:32:43.004Z' },
          sungBy: { arrayValue: { values: [{ stringValue: 'uid-a' }] } },
        },
      },
      {
        name: docName('series_1_ed_1'),
        fields: {
          sung: { booleanValue: false },
          sungAt: { nullValue: null },
          sungBy: { arrayValue: {} },
        },
      },
    ],
  })

  assert.deepEqual(states, [
    { id: 'series_1_op_1', sung: true, sungAt: '2026-02-21T01:32:43.004Z', sungBy: ['uid-a'] },
    { id: 'series_1_ed_1', sung: false, sungAt: null, sungBy: [] },
  ])
})

test('documents が無い・続きページがあるバックアップは拒否する', () => {
  assert.throws(() => sungStatesFromRestBackup({}), /documents/)
  assert.throws(() => sungStatesFromRestBackup({ documents: [], nextPageToken: 'x' }), /nextPageToken/)
})

test('demo- プロジェクトの Emulator 以外への書き込みは拒否する', () => {
  assert.doesNotThrow(() =>
    assertEmulatorTarget({ projectId: 'demo-sentai', emulatorHost: '127.0.0.1:8080' }),
  )
  assert.throws(
    () => assertEmulatorTarget({ projectId: 'demo-sentai', emulatorHost: undefined }),
    /FIRESTORE_EMULATOR_HOST/,
  )
  assert.throws(
    () => assertEmulatorTarget({ projectId: 'sentai-50th-song-tracker', emulatorHost: '127.0.0.1:8080' }),
    /demo-/,
  )
})

test('復元先 prod は本番プロジェクトかつ Emulator 設定なしの場合だけ許可する', () => {
  const prod = { target: 'prod', projectId: 'sentai-50th-song-tracker', emulatorHost: undefined }
  assert.doesNotThrow(() => assertRestoreTarget(prod))
  assert.throws(() => assertRestoreTarget({ ...prod, emulatorHost: '127.0.0.1:8080' }), /FIRESTORE_EMULATOR_HOST/)
  assert.throws(() => assertRestoreTarget({ ...prod, projectId: 'sentai-50th-song-tracker-dev' }), /sentai-50th-song-tracker/)
  assert.throws(() => assertRestoreTarget({ ...prod, target: 'production' }), /local \/ dev \/ prod/)
})

test('復元先 dev は開発用プロジェクトだけ許可し、本番 ID は拒否する', () => {
  const dev = { target: 'dev', projectId: 'sentai-50th-song-tracker-dev', emulatorHost: undefined }
  assert.doesNotThrow(() => assertRestoreTarget(dev))
  assert.throws(() => assertRestoreTarget({ ...dev, projectId: 'sentai-50th-song-tracker' }), /sentai-50th-song-tracker-dev/)
  assert.throws(() => assertRestoreTarget({ ...dev, emulatorHost: '127.0.0.1:8080' }), /FIRESTORE_EMULATOR_HOST/)
})

test('復元先 local は demo- の Emulator だけ許可する', () => {
  assert.doesNotThrow(() =>
    assertRestoreTarget({ target: 'local', projectId: 'demo-sentai', emulatorHost: '127.0.0.1:8080' }),
  )
  assert.throws(
    () => assertRestoreTarget({ target: 'local', projectId: 'sentai-50th-song-tracker', emulatorHost: '127.0.0.1:8080' }),
    /demo-/,
  )
})

test('歌唱状況の比較は sung/sungAt/sungBy だけを見る', () => {
  const state = { sung: true, sungAt: '2026-02-21T01:32:43.004Z', sungBy: ['uid-a'] }
  assert.equal(isSameSungState(state, { ...state, songTitle: 'x' }), true)
  assert.equal(isSameSungState(state, { ...state, sungBy: [] }), false)
})
