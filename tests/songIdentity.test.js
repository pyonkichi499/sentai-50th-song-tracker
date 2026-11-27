import test from 'node:test'
import assert from 'node:assert/strict'
import {
  findIdentityChanges,
  findSungDeletions,
  formatIdentityChange,
  parseIdListArg,
} from '../scripts/lib/song-identity.mjs'

const song = (id, songTitle, extra = {}) => ({
  id,
  seriesNumber: 10,
  songType: 'ED',
  songTitle,
  ...extra,
})

const existingById = new Map([
  ['series_10_ed_1', song('series_10_ed_1', 'ED1', { sung: true })],
  ['series_10_ed_2', song('series_10_ed_2', 'ED2', { sung: true })],
])

test('末尾への追加は問題なしと判定する', () => {
  const next = [song('series_10_ed_1', 'ED1'), song('series_10_ed_2', 'ED2'), song('series_10_ed_3', '新曲')]
  assert.deepEqual(findIdentityChanges(existingById, next), [])
  assert.deepEqual(findSungDeletions(existingById, next), [])
})

test('途中への挿入で ID がずれた曲を検出する', () => {
  const next = [song('series_10_ed_1', 'ED1'), song('series_10_ed_2', '新曲'), song('series_10_ed_3', 'ED2')]
  const changes = findIdentityChanges(existingById, next)
  assert.deepEqual(changes.map((change) => change.id), ['series_10_ed_2'])
  assert.equal(formatIdentityChange(changes[0]), 'series_10_ed_2: #10 ED 「ED2」 → #10 ED 「新曲」')
})

test('読みや歌手だけの変更は検出しない', () => {
  const next = [
    song('series_10_ed_1', 'ED1', { songTitleReading: 'いーでぃーわん', artist: '別の歌手' }),
    song('series_10_ed_2', 'ED2'),
  ]
  assert.deepEqual(findIdentityChanges(existingById, next), [])
})

test('--allow-change で指定した ID は許可する', () => {
  const next = [song('series_10_ed_1', 'ED1（誤字修正）'), song('series_10_ed_2', 'ED2')]
  assert.equal(findIdentityChanges(existingById, next).length, 1)
  assert.deepEqual(findIdentityChanges(existingById, next, new Set(['series_10_ed_1'])), [])
})

test('歌唱済みの曲の削除を検出し、未歌唱や許可済みは除外する', () => {
  const existing = new Map([...existingById, ['series_10_ed_3', song('series_10_ed_3', 'ED3', { sung: false })]])
  const next = [song('series_10_ed_1', 'ED1')]
  assert.deepEqual(findSungDeletions(existing, next), [{ id: 'series_10_ed_2', songTitle: 'ED2' }])
  assert.deepEqual(findSungDeletions(existing, next, new Set(['series_10_ed_2'])), [])
})

test('--name=a,b 形式の引数を解析する', () => {
  const args = ['data/songs.json', '--allow-change=a, b', '--allow-change=c', '--dry-run']
  assert.deepEqual([...parseIdListArg(args, '--allow-change')], ['a', 'b', 'c'])
  assert.deepEqual([...parseIdListArg(args, '--allow-delete')], [])
})
