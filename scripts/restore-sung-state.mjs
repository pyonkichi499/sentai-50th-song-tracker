// バックアップ（Firestore REST の songs レスポンス）から歌唱状況（sung / sungAt / sungBy）だけを復元する
// 使い方:
//   ローカル Emulator: npm run restore:sung:local -- backups/prod-XXXX/songs.json [--dry-run]
//   開発用クラウド: npm run restore:sung:dev -- backups/prod-XXXX/songs.json [--dry-run]
//   本番（緊急時のみ）: npm run restore:sung:prod -- backups/prod-XXXX/songs.json [--dry-run]
import fs from 'node:fs'
import process from 'node:process'
import { createInterface } from 'node:readline/promises'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import {
  assertRestoreTarget,
  isSameSungState,
  pickSungState,
  sungStatesFromRestBackup,
} from './lib/sung-state.mjs'

const MAX_BATCH_SIZE = 400
const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const target = args.find((arg) => arg.startsWith('--target='))?.slice('--target='.length) ?? 'local'
const backupPath = args.find((arg) => !arg.startsWith('-'))
const projectId = process.env.FIREBASE_PROJECT_ID

function fail(message) {
  console.error(`[restore] ${message}`)
  process.exit(1)
}

function describeState(state) {
  return state.sung ? `歌唱済み(${state.sungAt})` : '未歌唱'
}

// クラウド（dev / prod）へ書き込む前に、プロジェクト ID の手入力で確認する
async function confirmCloudWrite() {
  if (!process.stdin.isTTY) {
    fail('クラウドへの書き込みには対話的な確認が必要です（端末から実行してください）。')
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(`${target} ${projectId} に書き込みます。続けるにはプロジェクトIDを入力してください: `)
  rl.close()
  if (answer.trim() !== projectId) {
    fail('入力が一致しないため中止しました（何も書き込んでいません）。')
  }
}

if (!backupPath) {
  fail('バックアップファイルを指定してください（例: backups/prod-XXXX/songs.json）')
}

try {
  assertRestoreTarget({ target, projectId, emulatorHost: process.env.FIRESTORE_EMULATOR_HOST })
} catch (error) {
  fail(error.message)
}

let states
try {
  states = sungStatesFromRestBackup(JSON.parse(fs.readFileSync(backupPath, 'utf8')))
} catch (error) {
  fail(`バックアップを読めません: ${error.message}`)
}

initializeApp({ projectId })
const db = getFirestore()
const songsRef = db.collection('songs')

const snapshot = await songsRef.get()
if (snapshot.empty) {
  fail('songs がありません。先に曲を投入してください（ローカルは npm run firestore:seed:local）。')
}

const currentById = new Map(snapshot.docs.map((doc) => [doc.id, doc.data()]))
const backupIds = new Set(states.map((state) => state.id))
const targets = states.filter((state) => currentById.has(state.id))
const missingInTarget = states.filter((state) => !currentById.has(state.id))
const missingInBackup = [...currentById.keys()].filter((id) => !backupIds.has(id))
const changes = targets.filter((state) => !isSameSungState(state, currentById.get(state.id)))

console.log(
  `[restore] target=${target} (${projectId}) backup=${states.length} current=${currentById.size} ` +
    `対象=${targets.length}（歌唱済み ${targets.filter((state) => state.sung).length}） 変更=${changes.length}`,
)
if (missingInTarget.length > 0) {
  console.warn(`[restore] 復元先に存在しないためスキップ: ${missingInTarget.map((state) => state.id).join(', ')}`)
}
if (missingInBackup.length > 0) {
  console.warn(`[restore] バックアップに無いため変更しない: ${missingInBackup.join(', ')}`)
}
changes.forEach(({ id, ...state }) => {
  const current = currentById.get(id)
  console.log(`  ${id}「${current.songTitle}」: ${describeState(pickSungState(current))} → ${describeState(state)}`)
})

if (dryRun) {
  console.log('[restore] dry-run のため書き込みません')
  process.exit(0)
}
if (changes.length === 0) {
  console.log('[restore] 変更はありません（すでにバックアップと一致しています）')
  process.exit(0)
}
if (target !== 'local') {
  await confirmCloudWrite()
}

for (let i = 0; i < changes.length; i += MAX_BATCH_SIZE) {
  const batch = db.batch()
  changes.slice(i, i + MAX_BATCH_SIZE).forEach(({ id, ...state }) => {
    batch.update(songsRef.doc(id), state)
  })
  await batch.commit()
}

const restored = new Map((await songsRef.get()).docs.map((doc) => [doc.id, doc.data()]))
const mismatched = targets.filter((state) => !isSameSungState(state, restored.get(state.id)))
if (mismatched.length > 0) {
  fail(`復元後の値が一致しません: ${mismatched.map((state) => state.id).join(', ')}`)
}

const sungCount = [...restored.values()].filter((data) => data.sung === true).length
console.log(
  `[restore] 完了: ${changes.length} 件を更新し、対象 ${targets.length} 件すべての一致を確認（歌唱済み ${sungCount}/${restored.size}）`,
)
