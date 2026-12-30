import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/fonts.css'
import './styles/global.css'
import './styles/modules.css'
import './styles/universo.css'
import './styles/arvores.css'
import './styles/capa.css'
import './styles/tempo.css'
import './styles/themes.css'
import './styles/casca.css'
import './styles/biblioteca.css'
import App from './App'
import { SessionProvider } from './auth/session'
import { ToastProvider } from './components/ui'
import { applyPerfClass } from './lib/perf'
import { PrefsProvider } from './lib/prefs'

applyPerfClass()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PrefsProvider>
      <SessionProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </SessionProvider>
    </PrefsProvider>
  </StrictMode>,
)
