import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import PWAUpdatePrompt from './components/ui/PWAUpdatePrompt'
import ErrorBoundary from './components/ui/ErrorBoundary'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Login = lazy(() => import('./pages/Login'))
function Pages() {
  const { user } = useAuth()
  return (
    <Suspense fallback={<div className="notice">Opening your workspace…</div>}>
      <Routes>
        <Route
          path="/dashboard/*"
          element={user ? <Dashboard key={user.id} /> : <Navigate replace to="/login" />}
        />
        {['login', 'register'].map((path) => (
          <Route
            key={path}
            path={'/' + path}
            element={user ? <Navigate replace to="/dashboard" /> : <Login key={path} path={path} />}
          />
        ))}
        <Route path="*" element={<Navigate replace to="/dashboard" />} />
      </Routes>
    </Suspense>
  )
}
export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <Pages />
            <PWAUpdatePrompt />
            <Toaster position="bottom-center" />
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  )
}
