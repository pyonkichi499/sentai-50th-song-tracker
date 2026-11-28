import { parseCsvRows } from './csv.js'

// data/countdown-formulas.csv（episode,latex,note）を「残り曲数 → LaTeX」の Map にする
export function parseCountdownFormulas(rawText) {
  const formulas = new Map()

  for (const row of parseCsvRows(rawText)) {
    const count = Number(row.episode)
    if (!Number.isInteger(count) || count <= 0 || !row.latex) {
      console.warn('[countdown] skip invalid formula row:', row)
      continue
    }
    formulas.set(count, row.latex)
  }

  return formulas
}
