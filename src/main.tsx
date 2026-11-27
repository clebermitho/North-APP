import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import { queryClient } from './lib/queryClient'
import { AuthProvider } from './auth/AuthProvider'
import { ToastProvider } from './components/Toast'
import { App } from './App'
import '@fontsource-variable/outfit'
import './styles.css'
import { applyTheme, watchSystemTheme } from './lib/theme'
import { captureInstallPrompt } from './lib/install'

registerSW({ immediate: true })
applyTheme()
watchSystemTheme()
captureInstallPrompt()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
