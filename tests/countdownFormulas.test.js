import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import katex from 'katex'
import { parseCountdownFormulas } from '../src/lib/countdownFormulas.js'

const csvText = fs.readFileSync(new URL('../data/countdown-formulas.csv', import.meta.url), 'utf8')

test('数式ファイルは残り 1〜49 曲をすべて網羅する', () => {
  const formulas = parseCountdownFormulas(csvText)
  const expected = Array.from({ length: 49 }, (_, index) => index + 1)
  assert.deepEqual([...formulas.keys()].sort((a, b) => a - b), expected)
})

test('すべての数式が KaTeX でエラーなく描画できる', () => {
  for (const [count, latex] of parseCountdownFormulas(csvText)) {
    assert.doesNotThrow(() => katex.renderToString(latex, { throwOnError: true }), `episode ${count}: ${latex}`)
  }
})

test('クォートで囲まれたカンマ入りの数式を 1 列として読む', () => {
  const formulas = parseCountdownFormulas('episode,latex,note\n29,"A(3,2)=29",\n')
  assert.equal(formulas.get(29), 'A(3,2)=29')
})
