import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const PRODUCTION_PROJECT_ID = 'sentai-50th-song-tracker'

// 本番ビルドが Emulator や別プロジェクト（dev・demo）を向いたまま配信されるのを防ぐ
function assertProductionEnv(env) {
  const errors = []
  if (env.VITE_FIREBASE_PROJECT_ID !== PRODUCTION_PROJECT_ID) {
    errors.push(
      `VITE_FIREBASE_PROJECT_ID は ${PRODUCTION_PROJECT_ID} である必要があります（現在: ${env.VITE_FIREBASE_PROJECT_ID || '未設定'}）`,
    )
  }
  if (!env.VITE_FIREBASE_API_KEY || !env.VITE_FIREBASE_APP_ID) {
    errors.push('VITE_FIREBASE_API_KEY / VITE_FIREBASE_APP_ID が未設定です')
  }
  if (env.VITE_USE_FIREBASE_EMULATOR === 'true') {
    errors.push('VITE_USE_FIREBASE_EMULATOR=true のまま本番ビルドはできません')
  }
  if (errors.length > 0) {
    throw new Error(
      `本番ビルドの設定が不正です（.env.production.local を確認してください）:\n- ${errors.join('\n- ')}`,
    )
  }
}

// 本番以外（Emulator 接続・開発用クラウド接続）ではタブのタイトル末尾に (dev) を付けて見分けられるようにする
function devTitleSuffix(mode) {
  return {
    name: 'dev-title-suffix',
    transformIndexHtml(html) {
      if (mode === 'production') {
        return html
      }
      return html.replace(/<\/title>/, ' (dev)</title>')
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    assertProductionEnv(loadEnv(mode, process.cwd(), 'VITE_'))
  }

  return {
    plugins: [react(), devTitleSuffix(mode)],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) {
              return undefined
            }
            if (id.includes('/firebase/')) {
              return 'vendor-firebase'
            }
            if (id.includes('/fuse.js/')) {
              return 'vendor-fuse'
            }
            if (id.includes('/katex/')) {
              return 'vendor-katex'
            }
            if (id.includes('/react/') || id.includes('/react-dom/')) {
              return 'vendor-react'
            }
            return 'vendor'
          },
        },
      },
    },
  }
})
