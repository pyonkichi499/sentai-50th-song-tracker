import { Countdown } from './Countdown'
import { countdownFormulas } from '../lib/countdownFormulaData'

// カウントダウンの数式を、残り曲数の多い順（表示される順）にすべて並べる
const counts = [...countdownFormulas.keys()].sort((a, b) => b - a)

export function FormulasPreview() {
  return (
    <main className="app-shell">
      <header className="panel hero">
        <p className="eyebrow">開発用</p>
        <h1>数式プレビュー（{counts.length} 件）</h1>
      </header>
      {counts.map((count) => {
        const { note } = countdownFormulas.get(count)
        return (
          <section key={count} className="formula-preview-item">
            <h2 className="formula-preview-count">#{count}</h2>
            <Countdown remaining={count} />
            {note && <p className="subtext">{note}</p>}
          </section>
        )
      })}
      <section className="formula-preview-item">
        <h2 className="formula-preview-count">#0</h2>
        <Countdown remaining={0} />
      </section>
    </main>
  )
}
