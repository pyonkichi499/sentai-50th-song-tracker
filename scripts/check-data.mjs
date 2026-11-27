import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { songsFromCsvFile } from './lib/song-data.mjs'
import {
  findIdentityChanges,
  formatIdentityChange,
  parseIdListArg,
} from './lib/song-identity.mjs'

const args = process.argv.slice(2)
const filePath = args.find((arg) => !arg.startsWith('-')) || 'data/戦隊カラオケリスト.csv'
const allowChange = parseIdListArg(args, '--allow-change')
const absPath = path.resolve(filePath)

if (!fs.existsSync(absPath)) {
  console.error(`Data file not found: ${absPath}`)
  process.exit(1)
}

const ext = path.extname(absPath).toLowerCase()
const songs =
  ext === '.csv' ? songsFromCsvFile(absPath) : JSON.parse(fs.readFileSync(absPath, 'utf8'))
if (!Array.isArray(songs)) {
  console.error('songs data must be an array')
  process.exit(1)
}

const ids = new Set()
const duplicatedIds = new Set()

songs.forEach((song) => {
  if (ids.has(song.id)) {
    duplicatedIds.add(song.id)
  }
  ids.add(song.id)
})

console.log(`Total songs: ${songs.length}`)

if (duplicatedIds.size > 0) {
  console.error(`Duplicate IDs: ${Array.from(duplicatedIds).join(', ')}`)
  process.exit(1)
}

// コミット済み（HEAD）の同じファイルと比べ、既存 ID の曲が別の曲に変わっていないか確認する
function loadCommittedSongs() {
  try {
    const relativePath = `./${path.relative(process.cwd(), absPath)}`
    const text = execFileSync('git', ['show', `HEAD:${relativePath}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return JSON.parse(text)
  } catch {
    return null
  }
}

if (ext === '.json') {
  const committed = loadCommittedSongs()
  if (!committed) {
    console.warn('Skip ID shift check: committed version (HEAD) not found')
  } else {
    const committedById = new Map(committed.map((song) => [song.id, song]))
    const changes = findIdentityChanges(committedById, songs, allowChange)
    const removed = committed.filter((song) => !ids.has(song.id)).map((song) => song.id)

    if (removed.length > 0) {
      console.warn(`IDs removed since HEAD (sung records for them will be deleted on sync): ${removed.join(', ')}`)
    }
    if (changes.length > 0) {
      console.error('Existing IDs now point to different songs (ID shift?):')
      changes.forEach((change) => console.error(`  ${formatIdentityChange(change)}`))
      console.error('Append new songs at the end of the same series/type, or allow intentional changes with --allow-change=<id,...>')
      process.exit(1)
    }
  }
}

console.log('Data check passed')
