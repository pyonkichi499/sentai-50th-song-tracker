import formulasCsv from '../../data/countdown-formulas.csv?raw'
import { parseCountdownFormulas } from './countdownFormulas'

// Vite の ?raw 読み込みに依存するため、Node のテストから使う parseCountdownFormulas とはファイルを分けている
export const countdownFormulas = parseCountdownFormulas(formulasCsv)
