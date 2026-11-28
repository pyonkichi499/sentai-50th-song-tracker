import { parseCsvRows } from './csv.js'

// display モードでも arg min・max などの添字を真下ではなく右下に置く（Σ や分数の見た目は変えない）
export const COUNTDOWN_KATEX_OPTIONS = {
  displayMode: true,
  macros: {
    '\\max': '\\operatorname{max}',
    '\\min': '\\operatorname{min}',
    '\\underset': '#2\\nolimits_{#1}',
  },
}

// data/countdown-formulas.csv（episode,latex,note）を「残り曲数 → { latex, note }」の Map にする
export function parseCountdownFormulas(rawText) {
  const formulas = new Map()

  for (const row of parseCsvRows(rawText)) {
    const count = Number(row.episode)
    if (!Number.isInteger(count) || count <= 0 || !row.latex) {
      console.warn('[countdown] skip invalid formula row:', row)
      continue
    }
    formulas.set(count, { latex: row.latex, note: row.note })
  }

  return formulas
}
