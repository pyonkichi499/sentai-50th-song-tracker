import { useLayoutEffect, useRef } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { COUNTDOWN_KATEX_OPTIONS } from '../lib/countdownFormulas'
import { countdownFormulas } from '../lib/countdownFormulaData'

// これ以上は縮めず、残りのはみ出しは横スクロール（バー非表示）で送る
const MIN_FORMULA_SCALE = 0.6

// 数式が「あと」「曲」の間に入りきらないときだけ、入りきる大きさまで縮める
function useFitFormula(panelRef, formulaRef, innerRef, html) {
  useLayoutEffect(() => {
    const panel = panelRef.current
    const formula = formulaRef.current
    const inner = innerRef.current
    if (!panel || !formula || !inner) {
      return undefined
    }

    let scale = 1
    inner.style.fontSize = '1em'

    const fit = () => {
      // KaTeX は em 基準なので、今の幅を倍率で割れば等倍の幅になる
      const naturalWidth = inner.getBoundingClientRect().width / scale
      if (naturalWidth <= 0) {
        return
      }

      const panelStyle = getComputedStyle(panel)
      const siblings = [...panel.children].filter((child) => child !== formula)
      const siblingsWidth = siblings.reduce((sum, child) => sum + child.getBoundingClientRect().width, 0)
      const gapsWidth = (Number.parseFloat(panelStyle.columnGap) || 0) * siblings.length
      const availableWidth =
        panel.clientWidth -
        Number.parseFloat(panelStyle.paddingLeft) -
        Number.parseFloat(panelStyle.paddingRight) -
        siblingsWidth -
        gapsWidth -
        1

      const nextScale = Math.max(MIN_FORMULA_SCALE, Math.min(1, availableWidth / naturalWidth))
      if (Math.abs(nextScale - scale) > 0.001) {
        scale = nextScale
        inner.style.fontSize = `${scale}em`
      }
    }

    fit()
    // 画面幅の変化と、KaTeX フォントの読み込み完了による数式幅の変化の両方で測り直す
    const observer = new ResizeObserver(fit)
    observer.observe(panel)
    observer.observe(inner)
    return () => observer.disconnect()
  }, [panelRef, formulaRef, innerRef, html])
}

// 残り 0 曲で「おわり」、数式があるとき（1〜49 曲）は「あと(数式)曲」を表示する
export function Countdown({ remaining }) {
  const panelRef = useRef(null)
  const formulaRef = useRef(null)
  const innerRef = useRef(null)

  const formula = countdownFormulas.get(remaining)
  const html = formula
    ? katex.renderToString(formula.latex, { ...COUNTDOWN_KATEX_OPTIONS, throwOnError: false })
    : null

  useFitFormula(panelRef, formulaRef, innerRef, html)

  if (remaining === 0) {
    return (
      <section className="panel countdown-finished">
        <p>おわり</p>
      </section>
    )
  }

  if (!html) {
    return null
  }

  return (
    <section ref={panelRef} className="panel countdown-panel" aria-label={`あと${remaining}曲`}>
      <span className="countdown-label">あと</span>
      <div ref={formulaRef} className="countdown-formula" aria-hidden="true">
        <span ref={innerRef} className="countdown-formula-inner" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <span className="countdown-label">曲</span>
    </section>
  )
}
