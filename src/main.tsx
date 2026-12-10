import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/fonts.css'
import './styles/global.css'
import './styles/modules.css'
import App from './App'
import { SessionProvider } from './auth/session'
import { ToastProvider } from './components/ui'
import { applyPerfClass } from './lib/perf'

applyPerfClass()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </SessionProvider>
  </StrictMode>,
)
