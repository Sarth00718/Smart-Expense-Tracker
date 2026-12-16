import { Link } from 'react-router-dom'
import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Wallet,
  ArrowRight,
  Eye,
  EyeOff,
  TrendingUp,
  PieChart,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react'
import { useAuth, googleReady } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { explain } from '../services/api'

const highlights = [
  [TrendingUp, '#10b981', 'Real-time cash flow', 'Track income & expenses with instant INR analytics.'],
  [PieChart, '#f97316', 'Budgets & savings goals', 'Set monthly limits and hit targets with progress alerts.'],
  [Sparkles, '#a855f7', 'AI insights & bank import', 'Import CSV/Excel statements and ask your ledger anything.'],
]

export default function Login({ path }) {
  const register = path === 'register'
  const { login } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const reduced = useReducedMotion()
  const [error, set] = useState('')
  const [busy, wait] = useState(false)
  const [showPass, setShowPass] = useState(false)

  async function go(mode, data) {
    wait(true)
    set('')
    try {
      await login(mode, data)
    } catch (e) {
      set(explain(e))
    } finally {
      wait(false)
    }
  }

  return (
    <main className="auth">
      <section>
        <div className="brand">
          <i>
            <Wallet />
          </i>
          <span>Smart Expense</span>
        </div>
        <div className="auth-hero">
          <h1>
            Every rupee,
            <br />
            in perspective.
          </h1>
          <p>
            Track everyday spending, plan monthly budgets, and see your financial progress in one
            clean workspace.
          </p>
          <div className="auth-features">
            {highlights.map(([Icon, color, title, desc]) => (
              <div className="auth-feature" key={title}>
                <span className="auth-feature-icon" style={{ background: color + '28', color: '#fff' }}>
                  <Icon />
                </span>
                <div>
                  <b>{title}</b>
                  <small>{desc}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="auth-panel">
        <button
          type="button"
          className="icon auth-theme"
          aria-label="Toggle theme"
          onClick={toggleTheme}
        >
          {isDark ? <Sun /> : <Moon />}
        </button>

        <motion.form
          className="card auth-card stack"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.25 }}
          onSubmit={(e) => {
            e.preventDefault()
            go(path, Object.fromEntries(new FormData(e.target)))
          }}
        >
          <div className="tabs">
            <Link className={!register ? 'on' : ''} to="/login">
              Sign in
            </Link>
            <Link className={register ? 'on' : ''} to="/register">
              Create account
            </Link>
          </div>

          <div className="auth-head">
            <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
            <p>
              {register
                ? 'Start your personal finance workspace.'
                : 'Sign in to Smart Expense Tracker.'}
            </p>
          </div>

          {register && (
            <label>
              Full name
              <input
                name="fullName"
                placeholder="Aarav Sharma"
                autoComplete="name"
                maxLength={80}
                required
              />
            </label>
          )}

          <label>
            Email address
            <input
              type="email"
              name="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label>
            Password
            <div className="pass-wrap">
              <input
                type={showPass ? 'text' : 'password'}
                name="password"
                placeholder="••••••••"
                required
                autoComplete={register ? 'new-password' : 'current-password'}
              />
              <button
                type="button"
                className="icon pass-toggle"
                aria-label={showPass ? 'Hide password' : 'Show password'}
                onClick={() => setShowPass((v) => !v)}
              >
                {showPass ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>

          {register && (
            <small>Use at least 8 characters with mixed case, a number, and a symbol.</small>
          )}

          {error && (
            <p className="auth-alert" role="alert">
              {error}
            </p>
          )}

          <button className="btn primary" disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight />
          </button>

          {googleReady && !register && (
            <button
              className="link"
              style={{ justifyContent: 'center' }}
              type="button"
              disabled={busy}
              onClick={(e) => {
                if (e.target.form.reportValidity())
                  go('firebase', Object.fromEntries(new FormData(e.target.form)))
              }}
            >
              Use verified Firebase email
            </button>
          )}

          {googleReady && (
            <>
              <div className="auth-divider">
                <span>or continue with</span>
              </div>
              <button
                type="button"
                className="btn auth-google"
                onClick={() => go('google')}
                disabled={busy}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.04v3.14C3.05 21.17 7.21 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.03 14.04A7.2 7.2 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.04A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.04 5.18l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.83 1.04 6.82l3.99 3.14c.98-2.94 3.73-5.21 6.97-5.21Z"
                  />
                </svg>
                Continue with Google
              </button>
            </>
          )}
        </motion.form>
      </div>
    </main>
  )
}
