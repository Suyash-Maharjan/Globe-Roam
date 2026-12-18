import { StrictMode } from 'react'
if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AuthProvider from './components/AuthProvider.jsx'
import ToastProvider from './components/ToastProvider.jsx'
import DestinationsProvider from './components/DestinationsProvider.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <DestinationsProvider>
          <App />
        </DestinationsProvider>
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
)
