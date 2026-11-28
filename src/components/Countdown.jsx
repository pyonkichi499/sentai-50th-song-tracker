import katex from 'katex'
import 'katex/dist/katex.min.css'
import formulasCsv from '../../data/countdown-formulas.csv?raw'
import { parseCountdownFormulas } from '../lib/countdownFormulas'

const formulas = parseCountdownFormulas(formulasCsv)

// 残り曲数に対応する数式があるとき（1〜49 曲）だけ「あと(数式)曲」を表示する
export function Countdown({ remaining }) {
  const latex = formulas.get(remaining)
  if (!latex) {
    return null
  }

  const html = katex.renderToString(latex, { displayMode: true, throwOnError: false })

  return (
    <section className="panel countdown-panel" aria-label={`あと${remaining}曲`}>
      <span className="countdown-label">あと</span>
      <div
        className="countdown-formula"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <span className="countdown-label">曲</span>
    </section>
  )
}
