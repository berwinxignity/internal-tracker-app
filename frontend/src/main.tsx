import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadPlatformSettings } from './data/platformSettings'
import './index.css'
import { removeLegacyStorage } from './legacyStorage'

removeLegacyStorage()
void loadPlatformSettings()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
