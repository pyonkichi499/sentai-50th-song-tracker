import test from 'node:test'
import assert from 'node:assert/strict'
import { assertSeedTarget } from '../scripts/lib/firestore-target.mjs'

test('demo- は Emulator 指定あり、本番 ID は Emulator 指定なしの場合だけ許可する', () => {
  assert.doesNotThrow(() => assertSeedTarget({ projectId: 'demo-sentai', emulatorHost: '127.0.0.1:8080' }))
  assert.doesNotThrow(() => assertSeedTarget({ projectId: 'sentai-50th-song-tracker', emulatorHost: undefined }))
})

test('demo- なのに Emulator 指定が無い場合は拒否する（本物の Firebase へ接続させない）', () => {
  assert.throws(() => assertSeedTarget({ projectId: 'demo-sentai', emulatorHost: undefined }), /Emulator 専用/)
})

test('本物のプロジェクト ID に Emulator 指定が付いている場合は拒否する', () => {
  assert.throws(
    () => assertSeedTarget({ projectId: 'sentai-50th-song-tracker', emulatorHost: '127.0.0.1:8080' }),
    /demo- で始まりません/,
  )
})

test('未設定・空白などを含む不正な ID は拒否する', () => {
  assert.throws(() => assertSeedTarget({ projectId: undefined, emulatorHost: undefined }), /不正/)
  assert.throws(
    () => assertSeedTarget({ projectId: 'demo-sentai FIRESTORE_EMULATOR_HOST=127.0.0.1:8080', emulatorHost: undefined }),
    /不正/,
  )
})
