import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { applyTheme } from './theme'
import App from './App'
import { ZitereToaster } from './notify'

applyTheme()

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  applyTheme()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <ZitereToaster />
  </StrictMode>,
)
