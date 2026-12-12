import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { ZitereToaster } from './notify'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <ZitereToaster />
  </StrictMode>,
)
