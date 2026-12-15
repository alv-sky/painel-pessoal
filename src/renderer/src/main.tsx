import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import App from './App'
import './styles/index.css'
import { installWebApi, registerServiceWorker } from './lib/webApi'

// Opened in a phone's browser there is no Electron bridge: build window.api over the network.
if (!window.api) {
  installWebApi()
  registerServiceWorker()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
