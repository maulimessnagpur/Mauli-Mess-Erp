import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ClerkProvider } from '@clerk/react'
import './index.css'
import App from './App.jsx'
import ToastProvider from './context/ToastProvider'
import AuthProvider from './context/AuthProvider'
import ErpProvider from './context/ErpProvider'

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!clerkPublishableKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in client/.env')
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      afterSignOutUrl="/"
      appearance={{
        layout: { unsafe_disableDevelopmentModeWarnings: true },
        elements: { footer: { display: 'none' }, badge: { display: 'none' } },
      }}
    >
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <ErpProvider>
              <App />
            </ErpProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ClerkProvider>
  </StrictMode>
)
