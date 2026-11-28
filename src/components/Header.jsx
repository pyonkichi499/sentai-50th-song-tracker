// 本番以外（Emulator 接続・開発用クラウド接続）では本番と見分けられるよう見出しに印を付ける
const isDevBuild = import.meta.env.MODE !== 'production'

export function Header() {
  return (
    <header className="panel hero">
      <p className="eyebrow">戦隊マラソンカラオケ</p>
      <h1>
        {isDevBuild && <span className="dev-badge">[開発版] </span>}
        OP/ED 歌唱トラッカー
      </h1>
    </header>
  )
}
