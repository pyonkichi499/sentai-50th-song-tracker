import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import katex from 'katex'
import { COUNTDOWN_KATEX_OPTIONS, parseCountdownFormulas } from '../src/lib/countdownFormulas.js'

const csvText = fs.readFileSync(new URL('../data/countdown-formulas.csv', import.meta.url), 'utf8')

test('数式ファイルは残り 1〜49 曲をすべて網羅する', () => {
  const formulas = parseCountdownFormulas(csvText)
  const expected = Array.from({ length: 49 }, (_, index) => index + 1)
  assert.deepEqual([...formulas.keys()].sort((a, b) => a - b), expected)
})

test('すべての数式が KaTeX でエラーなく描画できる', () => {
  for (const [count, { latex }] of parseCountdownFormulas(csvText)) {
    assert.doesNotThrow(
      () => katex.renderToString(latex, { ...COUNTDOWN_KATEX_OPTIONS, throwOnError: true }),
      `episode ${count}: ${latex}`,
    )
  }
})

test('arg min や max の添字は真下ではなく右下に置く', () => {
  const render = (latex) => katex.renderToString(latex, COUNTDOWN_KATEX_OPTIONS)
  // 真下に置くときは op-limits、右下に置くときは msupsub で組まれる
  for (const latex of ['\\underset{y}{\\arg\\min}\\ [x]=40', '\\max_{G}\\chi(G)=4']) {
    const html = render(latex)
    assert.ok(!html.includes('op-limits'), latex)
    assert.ok(html.includes('msupsub'), latex)
  }
  assert.ok(render('\\sum_{n=1}^{\\infty}n^{-2}').includes('op-limits'))
})

test('クォートで囲まれたカンマ入りの数式を 1 列として読む', () => {
  const formulas = parseCountdownFormulas('episode,latex,note\n29,"A(3,2)=29",アッカーマン関数\n')
  assert.deepEqual(formulas.get(29), { latex: 'A(3,2)=29', note: 'アッカーマン関数' })
})
