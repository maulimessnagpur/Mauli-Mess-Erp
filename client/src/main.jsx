import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ClerkProvider } from '@clerk/clerk-react'
import './index.css'
import App from './App.jsx'
import ToastProvider from './context/ToastProvider'
import AuthProvider from './context/AuthProvider'
import { isClerkConfigured } from './context/authContext'
import ErpProvider from './context/ErpProvider'

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || ''

const appTree = (
  <BrowserRouter>
    <ToastProvider>
      <AuthProvider>
        <ErpProvider>
          <App />
        </ErpProvider>
      </AuthProvider>
    </ToastProvider>
  </BrowserRouter>
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isClerkConfigured() ? (
      <ClerkProvider publishableKey={clerkPublishableKey} afterSignOutUrl="/">
        {appTree}
      </ClerkProvider>
    ) : (
      appTree
    )}
  </StrictMode>
)
