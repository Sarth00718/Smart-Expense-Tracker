import { lazy, Suspense, useState, useEffect } from 'react'
import { NavLink, Link, useLocation, Routes, Route, Navigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ArrowLeftRight,
  Target,
  CalendarDays,
  PieChart,
  Sparkles,
  Award,
  Settings,
  LogOut,
  PanelLeft,
  Menu,
  Plus,
  Moon,
  Sun,
  ScanLine,
  Cloud,
  CloudOff,
  Repeat,
  Check,
  ChevronRight,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useData } from '../hooks/useData'
import { Workspace, Brand, Modal, State } from '../components/ui/Workspace'
import { pending, changeItem, sync } from '../utils/offlineQueue'
import ErrorBoundary from '../components/ui/ErrorBoundary'
import Entry from '../components/forms/ExpenseForm'
const Home = lazy(() => import('../components/features/dashboard/DashboardHome'))
const Ledger = lazy(() => import('../components/features/expenses/Expenses'))
const Plans = lazy(() => import('../components/features/budgets/Budgets'))
const SettingsPage = lazy(() => import('../components/features/settings/Settings'))
const Assistant = lazy(() => import('../components/features/ai/AIAssistant'))
const links = [
  [
    'Workspace',
    [
      ['', 'Overview', LayoutDashboard, '#3b82f6'],
      ['expenses', 'Transactions', ArrowLeftRight, '#ef4444'],
      ['receipt', 'Scan receipt', ScanLine, '#06b6d4'],
    ],
  ],
  [
    'Planning',
    [
      ['budgets', 'Budgets', PieChart, '#f97316'],
      ['goals', 'Goals', Target, '#8b5cf6'],
      ['schedules', 'Recurring', Repeat, '#10b981'],
    ],
  ],
  [
    'Insights',
    [
      ['analytics', 'Analytics', CalendarDays, '#6366f1'],
      ['ai', 'AI assistant', Sparkles, '#a855f7'],
      ['achievements', 'Achievements', Award, '#f59e0b'],
    ],
  ],
  ['Account', [['settings', 'Settings', Settings, '#64748b']]],
]
function Connection({ owner }) {
  const [items, set] = useState(() => pending(owner)),
    [online, net] = useState(navigator.onLine),
    [open, show] = useState(false)
  useEffect(() => {
    function refresh() {
      set(pending(owner))
    }
    function connect() {
      net(navigator.onLine)
      sync(owner).catch(() => toast.error('Could not sync. Check your session.'))
    }
    function done() {
      toast.success('Changes synced')
    }
    const events = {
      online: connect,
      offline: connect,
      'queue:change': refresh,
      'queue:synced': done,
      storage: refresh,
    }
    Object.entries(events).forEach(([k, v]) => window.addEventListener(k, v))
    connect()
    return () => Object.entries(events).forEach(([k, v]) => window.removeEventListener(k, v))
  }, [owner])
  return (
    <>
      <button className="connection" onClick={() => show(true)}>
        {online ? <Cloud /> : <CloudOff />}
        {items.length ? items.length + ' queued' : online ? 'Online' : 'Offline'}
      </button>
      {open && (
        <Modal title="Sync status" close={() => show(false)}>
          <p>
            {online ? 'Online' : 'Offline'} · {items.length} changes waiting
          </p>
          {items.map((i) => (
            <div key={i.id} className="line row">
              {i.data.category || i.data.source} · {i.data.date} · {i.status}
              <button
                className="link"
                onClick={() => {
                  if (confirm('Discard this pending change? Check your ledger first.'))
                    changeItem(i, true)
                }}
              >
                Discard
              </button>
            </div>
          ))}
          {!items.length ? (
            <p>
              <Check /> No pending changes
            </p>
          ) : (
            <button
              className="btn"
              disabled={!online}
              onClick={() => sync(owner, true).catch(() => toast.error('Sync unavailable'))}
            >
              Retry sync
            </button>
          )}
          {localStorage.getItem('offline-request-queue') && (
            <p>
              Legacy queue isolated. Requests with unknown ownership will never replay automatically.
            </p>
          )}
        </Modal>
      )}
    </>
  )
}
export default function Dashboard() {
  const { user, logout } = useAuth(),
    { isDark, toggleTheme } = useTheme()
  const { pathname } = useLocation()
  const section = pathname.split('/')[2] || ''
  const route = section === 'income' ? 'expenses' : section === 'heatmap' ? 'analytics' : section
  const [group, current] =
    links.map(([group, rows]) => [group, rows.find((x) => x[0] === route)]).find((x) => x[1]) || []
  const [small, collapse] = useState(localStorage.sidebar === 'small'),
    [menu, toggle] = useState(false),
    [draft, edit] = useState(null)
  const cats = useData('/users/categories')
  const cacheKey = 'tracker.labels.' + user.id
  useEffect(() => {
    if (cats.data)
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(cats.data.categories))
      } catch {
        /* storage unavailable */
      }
  }, [cats.data, cacheKey])
  let categories = cats.data?.categories
  if (!categories && !navigator.onLine)
    try {
      categories = JSON.parse(sessionStorage.getItem(cacheKey))
    } catch {
      /* missing cache */
    }
  const open = (kind = 'expense', item = {}, mode = '') => edit({ kind, item, mode })
  useEffect(() => {
    toggle(false)
    window.scrollTo(0, 0)
  }, [pathname])
  const nav = links.map(([name, rows]) => (
    <div key={name}>
      <small>{name}</small>
      {rows.map(([url, text, Icon, color]) => (
        <NavLink
          key={url}
          to={'/dashboard' + (url ? '/' + url : '')}
          className={route === url ? 'selected' : ''}
          style={{ '--nav-accent': color }}
          title={text}
          onClick={() => toggle(false)}
        >
          <span
            className="nav-icon"
            style={{
              background: route === url ? color : color + '1a',
              color: route === url ? '#ffffff' : color,
            }}
          >
            <Icon />
          </span>
          <span>{text}</span>
        </NavLink>
      ))}
    </div>
  ))
  const initials = (user.fullName || user.email)
    .split(' ')
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase()
  return (
    <Workspace.Provider value={{ open, cats, categories }}>
      <div className={'shell ' + (small ? 'compact' : '')}>
        <aside>
          <Brand />
          <nav>{nav}</nav>
          <div className="person">
            <Link to="/dashboard/settings" className="avatar">
              {initials}
            </Link>
            <div>
              <b>{user.fullName}</b>
              <small>{user.email}</small>
            </div>
            <button aria-label="Sign out" onClick={logout} className="icon">
              <LogOut />
            </button>
          </div>
        </aside>
        <header>
          <div className="flexline">
            <button
              className="icon desk"
              aria-label="Toggle sidebar"
              onClick={() => {
                localStorage.sidebar = small ? 'full' : 'small'
                collapse(!small)
              }}
            >
              <PanelLeft />
            </button>
            <button className="icon mobile" aria-label="Open menu" onClick={() => toggle(true)}>
              <Menu />
            </button>
            <span className="crumb">
              {group}
              <ChevronRight />
            </span>
            <b>{current?.[1]}</b>
          </div>
          <div className="flexline">
            <Connection owner={user.id} />
            <button className="icon" aria-label="Toggle theme" onClick={toggleTheme}>
              {isDark ? <Sun /> : <Moon />}
            </button>
            <Link to="/dashboard/settings" aria-label="Profile" className="avatar">
              {initials}
            </Link>
          </div>
        </header>
        {menu && (
          <Modal title="Smart Expense" close={() => toggle(false)}>
            <nav>{nav}</nav>
            <button className="btn" onClick={logout}>
              <LogOut />
              Sign out
            </button>
          </Modal>
        )}
        <main>
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<div className="loading">Loading…</div>}>
              <Routes>
                <Route index element={<Home />} />
                {['analytics', 'heatmap'].map((k) => (
                  <Route key={k} path={k} element={<Home analytics />} />
                ))}
                {['expenses', 'income'].map((k) => (
                  <Route
                    key={k}
                    path={k}
                    element={<Ledger key={k} kind={k === 'income' ? 'income' : 'expense'} />}
                  />
                ))}
                {['budgets', 'goals', 'schedules'].map((k) => (
                  <Route key={k} path={k} element={<Plans key={k} tab={k} />} />
                ))}
                <Route
                  path="receipt"
                  element={
                    <section className="card stack">
                      <h1>Scan receipt</h1>
                      <p style={{ margin: 0 }}>
                        Choose a receipt, review the extracted details and confirm the expense.
                      </p>
                      <button
                        className="btn primary"
                        style={{ justifySelf: 'start', marginTop: 6 }}
                        onClick={() => open('expense', {}, 'scan')}
                      >
                        <ScanLine />
                        Choose receipt
                      </button>
                    </section>
                  }
                />
                <Route path="ai" element={<Assistant />} />
                {['settings', 'achievements'].map((k) => (
                  <Route key={k} path={k} element={<SettingsPage tab={k} />} />
                ))}
                <Route path="*" element={<Navigate replace to="/dashboard" />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>
        <div className="dock">
          <Link to="/dashboard">
            <LayoutDashboard />
            Home
          </Link>
          <Link to="/dashboard/expenses">
            <ArrowLeftRight />
            Activity
          </Link>
          <button aria-label="Add transaction" onClick={() => open()}>
            <Plus />
          </button>
          <Link to="/dashboard/budgets">
            <Target />
            Plan
          </Link>
          <button onClick={() => toggle(true)}>
            <Menu />
            More
          </button>
        </div>
        {draft && (
          <Modal
            title={draft.item._id ? 'Edit transaction' : 'Add transaction'}
            close={() => edit(null)}
          >
            {categories ? <Entry {...draft} close={() => edit(null)} /> : <State source={cats} />}
          </Modal>
        )}
      </div>
    </Workspace.Provider>
  )
}
