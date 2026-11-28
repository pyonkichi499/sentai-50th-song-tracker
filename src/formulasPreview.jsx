import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { FormulasPreview } from './components/FormulasPreview'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <FormulasPreview />
  </StrictMode>,
)
