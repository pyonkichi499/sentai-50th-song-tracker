// 曲 ID は「戦隊内・種類内の並び順」から作られるため、CSV の途中に曲を挿入すると後続の ID がずれ、
// 歌唱状況が別の曲に付け替わる。ここでは既存 ID の曲が別の曲に変わっていないかを検出する。
export const IDENTITY_KEYS = ['seriesNumber', 'songType', 'songTitle']

function pickIdentity(song) {
  return Object.fromEntries(IDENTITY_KEYS.map((key) => [key, song?.[key] ?? null]))
}

// `--name=id1,id2` 形式の引数を Set にする
export function parseIdListArg(args, name) {
  const prefix = `${name}=`
  return new Set(
    args
      .filter((arg) => arg.startsWith(prefix))
      .flatMap((arg) => arg.slice(prefix.length).split(','))
      .map((id) => id.trim())
      .filter(Boolean),
  )
}

// baseById（既存データ）にある ID のうち、戦隊番号・種類・曲名が変わる曲を返す
export function findIdentityChanges(baseById, songs, allowIds = new Set()) {
  return songs
    .filter((song) => baseById.has(song.id) && !allowIds.has(song.id))
    .map((song) => ({
      id: song.id,
      before: pickIdentity(baseById.get(song.id)),
      after: pickIdentity(song),
    }))
    .filter(({ before, after }) => IDENTITY_KEYS.some((key) => before[key] !== after[key]))
}

// 新しいデータから消える ID のうち、歌唱済み（記録が失われる）の曲を返す
export function findSungDeletions(existingById, songs, allowIds = new Set()) {
  const nextIds = new Set(songs.map((song) => song.id))
  return [...existingById.entries()]
    .filter(([id, data]) => !nextIds.has(id) && data?.sung === true && !allowIds.has(id))
    .map(([id, data]) => ({ id, songTitle: data.songTitle ?? null }))
}

export function formatIdentityChange({ id, before, after }) {
  const describe = (identity) => `#${identity.seriesNumber} ${identity.songType} 「${identity.songTitle}」`
  return `${id}: ${describe(before)} → ${describe(after)}`
}
