import { AdminPage } from './pages/AdminPage'
import { LandingPage } from './pages/LandingPage'
import { ScreenPage } from './pages/ScreenPage'

function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'

  if (path === '/pantalla') {
    return <ScreenPage />
  }
  if (path === '/admin') {
    return <AdminPage />
  }
  return <LandingPage />
}

export default App
