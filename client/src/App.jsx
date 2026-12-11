import AppRoutes from './routes'
import { AppErrorBoundary, ConnectionBanner } from './components/ConnectionBanner'

function App() {
  return (
    <AppErrorBoundary>
      <ConnectionBanner />
      <AppRoutes />
    </AppErrorBoundary>
  )
}

export default App
