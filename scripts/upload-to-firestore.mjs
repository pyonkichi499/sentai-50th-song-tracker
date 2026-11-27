import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { assertSeedTarget } from './lib/firestore-target.mjs'
import { buildSeriesRecordsFromSongs, songsFromCsvFile } from './lib/song-data.mjs'
import {
  findIdentityChanges,
  findSungDeletions,
  formatIdentityChange,
  parseIdListArg,
} from './lib/song-identity.mjs'

const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
const projectId = process.env.FIREBASE_PROJECT_ID
const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const allowChange = parseIdListArg(args, '--allow-change')
const allowDelete = parseIdListArg(args, '--allow-delete')
const dataPath = args.find((arg) => !arg.startsWith('-')) || 'data/戦隊カラオケリスト.csv'

try {
  assertSeedTarget({ projectId, emulatorHost: process.env.FIRESTORE_EMULATOR_HOST })
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
const absDataPath = path.resolve(dataPath)

if (!fs.existsSync(absDataPath)) {
  console.error(`Data file not found: ${absDataPath}`)
  process.exit(1)
}

if (!getApps().length) {
  if (serviceAccountPath) {
    const absServiceAccountPath = path.resolve(serviceAccountPath)
    if (!fs.existsSync(absServiceAccountPath)) {
      console.error(`Service account file not found: ${absServiceAccountPath}`)
      process.exit(1)
    }

    const serviceAccount = JSON.parse(fs.readFileSync(absServiceAccountPath, 'utf8'))
    initializeApp({
      credential: cert(serviceAccount),
      projectId,
    })
  } else {
    initializeApp({
      credential: applicationDefault(),
      projectId,
    })
  }
}

const db = getFirestore()
const ext = path.extname(absDataPath).toLowerCase()
const songs =
  ext === '.csv' ? songsFromCsvFile(absDataPath) : JSON.parse(fs.readFileSync(absDataPath, 'utf8'))

if (!Array.isArray(songs) || songs.length === 0) {
  console.error('songs data must be a non-empty array')
  process.exit(1)
}

let batch = db.batch()
let count = 0
let songTotal = 0
let songDeleted = 0
let songCreated = 0
let songUpdated = 0
let seriesDeleted = 0
let seriesCreated = 0
let seriesUpdated = 0
const MAX_BATCH_SIZE = 400

const flushBatch = async () => {
  if (count === 0) {
    return
  }
  if (dryRun) {
    batch = db.batch()
    count = 0
    return
  }
  await batch.commit()
  batch = db.batch()
  count = 0
}

const expectedIds = new Set(songs.map((song) => song.id).filter(Boolean))
const snapshot = await db.collection('songs').get()
const existingSongIds = new Set(snapshot.docs.map((snapshotDoc) => snapshotDoc.id))

// 書き込む前に、歌唱状況が別の曲に付け替わる・消える変更が無いか確認する（1件でもあれば何も書かずに終了）
const existingById = new Map(snapshot.docs.map((snapshotDoc) => [snapshotDoc.id, snapshotDoc.data()]))
const identityChanges = findIdentityChanges(existingById, songs, allowChange)
const sungDeletions = findSungDeletions(existingById, songs, allowDelete)
if (identityChanges.length > 0 || sungDeletions.length > 0) {
  if (identityChanges.length > 0) {
    console.error('既存 ID の曲が別の曲に変わります（ID のずれの可能性）。歌唱状況が別の曲に付け替わります:')
    identityChanges.forEach((change) => console.error(`  ${formatIdentityChange(change)}`))
    console.error('  意図した修正（曲名の誤字修正など）なら --allow-change=<id,...> を付けて再実行してください')
  }
  if (sungDeletions.length > 0) {
    console.error('歌唱済みの曲が削除され、歌唱記録が失われます:')
    sungDeletions.forEach(({ id, songTitle }) => console.error(`  ${id}: 「${songTitle}」`))
    console.error('  意図した削除なら --allow-delete=<id,...> を付けて再実行してください')
  }
  console.error(`中止しました（${projectId} には何も書き込んでいません）`)
  process.exit(1)
}

snapshot.docs.forEach((snapshotDoc) => {
  if (expectedIds.has(snapshotDoc.id)) {
    return
  }
  batch.delete(snapshotDoc.ref)
  count += 1
  songDeleted += 1
})

await flushBatch()

for (const song of songs) {
  const { id, sung, sungAt, sungBy, ...meta } = song
  if (!id) {
    continue
  }
  const exists = existingSongIds.has(id)
  if (exists) {
    songUpdated += 1
  } else {
    songCreated += 1
  }
  const payload = exists ? meta : { ...meta, sung, sungAt, sungBy }

  const ref = db.collection('songs').doc(id)
  batch.set(ref, payload, { merge: true })
  count += 1
  songTotal += 1

  if (count === MAX_BATCH_SIZE) {
    await flushBatch()
  }
}

const seriesRecords = buildSeriesRecordsFromSongs(songs)
const expectedSeriesIds = new Set(seriesRecords.map((series) => series.id))
const seriesSnapshot = await db.collection('series').get()
const existingSeriesIds = new Set(seriesSnapshot.docs.map((snapshotDoc) => snapshotDoc.id))

seriesSnapshot.docs.forEach((snapshotDoc) => {
  if (expectedSeriesIds.has(snapshotDoc.id)) {
    return
  }
  batch.delete(snapshotDoc.ref)
  count += 1
  seriesDeleted += 1
})

await flushBatch()

for (const series of seriesRecords) {
  const { id, ...payload } = series
  if (!id) {
    continue
  }

  if (existingSeriesIds.has(id)) {
    seriesUpdated += 1
  } else {
    seriesCreated += 1
  }

  const ref = db.collection('series').doc(id)
  batch.set(ref, payload, { merge: true })
  count += 1

  if (count === MAX_BATCH_SIZE) {
    await flushBatch()
  }
}

await flushBatch()

if (dryRun) {
  console.log(
    `[dry-run] songs: create=${songCreated}, update=${songUpdated}, delete=${songDeleted}, totalInput=${songTotal}`,
  )
  console.log(
    `[dry-run] series: create=${seriesCreated}, update=${seriesUpdated}, delete=${seriesDeleted}, totalInput=${seriesRecords.length}`,
  )
} else {
  console.log(
    `Synced Firestore project ${projectId}: songs(created ${songCreated}, updated ${songUpdated}, deleted ${songDeleted}), series(created ${seriesCreated}, updated ${seriesUpdated}, deleted ${seriesDeleted})`,
  )
}
