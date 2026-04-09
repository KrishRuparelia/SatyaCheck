import './styles/global.css'
import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { getToken } from './storage'
import Navbar from './components/Navbar'
import Login from './pages/Login'
import Home from './pages/Home'
import History from './pages/History'

// Async-aware protected route — reads token from chrome.storage.local
function Protected({ children }) {
  const [status, setStatus] = useState('checking') // 'checking' | 'ok' | 'denied'

  useEffect(() => {
    getToken().then((t) => setStatus(t ? 'ok' : 'denied'))
  }, [])

  if (status === 'checking') return null           // render nothing while resolving
  if (status === 'denied')   return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        <Route path="/login"   element={<Login />} />
        <Route path="/"        element={<Protected><Home /></Protected>} />
        <Route path="/history" element={<Protected><History /></Protected>} />
        <Route path="*"        element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
