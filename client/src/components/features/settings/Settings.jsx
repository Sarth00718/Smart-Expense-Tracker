import { useState } from 'react'
import toast from 'react-hot-toast'
import { X } from 'lucide-react'
import { useAuth } from '../../../context/AuthContext'
import { useTheme } from '../../../context/ThemeContext'
import { useData } from '../../../hooks/useData'
import { State, Title, useSpace, dateKey } from '../../ui/Workspace'
import { Export } from '../../ui/Export'
import api, { explain, invalidate } from '../../../services/api'
function Awards() {
  const state = useData('/achievements')
  return (
    <>
      <Title>Achievements</Title>
      <State source={state} />
      {state.data?.earned.length === 0 && (
        <div className="card">Start logging transactions to earn your first milestone.</div>
      )}
      <div className="tiles">
        {state.data?.earned.map((a) => (
          <section className="card" key={a.badgeName}>
            <h2>
              {a.icon} {a.title}
            </h2>
            <p>{a.description}</p>
            <small>{dateKey(a.earnedAt)}</small>
          </section>
        ))}
      </div>
    </>
  )
}
function Categories({ kind }) {
  const { categories } = useSpace()
  const [value, set] = useState('')
  async function update(list) {
    try {
      await api.put('/users/categories', { [kind]: list })
      set('')
      invalidate()
      toast.success('Categories updated')
    } catch (e) {
      toast.error(explain(e))
    }
  }
  const options = categories[kind]
  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault()
        update([...options, { label: value.trim(), value: value.trim() }])
      }}
    >
      <h2>{kind === 'expense' ? 'Expense categories' : 'Income sources'}</h2>
      <div className="flexline">
        {options.map((c) => (
          <button
            type="button"
            className="tag"
            key={c.value}
            aria-label={'Archive ' + c.value}
            onClick={() => {
              if (
                confirm(
                  'Archive ' + c.value + '? Check active schedules first. Existing history will stay.',
                )
              )
                update(options.filter((x) => x.value !== c.value))
            }}
          >
            {c.value} <X />
          </button>
        ))}
      </div>
      <label>
        New {kind === 'expense' ? 'category' : 'source'}
        <input maxLength={64} required value={value} onChange={(e) => set(e.target.value)} />
      </label>
      <button className="btn">Add</button>
    </form>
  )
}
export default function Settings({ tab }) {
  const { user, save, logout } = useAuth(),
    { toggleTheme, isDark } = useTheme(),
    { cats, categories } = useSpace()
  if (tab === 'achievements') return <Awards />
  async function update(e, path) {
    e.preventDefault()
    try {
      const r = await api.put('/users/' + path, Object.fromEntries(new FormData(e.target)))
      if (r.data.user) save({ ...user, ...r.data.user })
      else logout()
      toast.success('Updated')
    } catch (e) {
      toast.error(explain(e))
    }
  }
  return (
    <>
      <Title actions={<Export />}>Settings</Title>
      <div className="pair">
        <form className="card stack" onSubmit={(e) => update(e, 'profile')}>
          <h2>Profile</h2>
          <label>
            Full name
            <input name="fullName" defaultValue={user.fullName} required maxLength={80} />
          </label>
          <label>
            Email
            <input
              type="email"
              name="email"
              defaultValue={user.email}
              required
              readOnly={user.authProvider !== 'local'}
            />
          </label>
          <button className="btn primary">Save profile</button>
        </form>
        <div className="card stack">
          <h2>Preferences</h2>
          <p>Indian rupees · Asia/Kolkata</p>
          <button className="btn" onClick={toggleTheme}>
            Use {isDark ? 'light' : 'dark'} mode
          </button>
          <p>Biometric sign-in is unavailable until server verification is configured.</p>
          <button className="link" onClick={logout}>
            Sign out
          </button>
        </div>
        <State source={cats} />
        {categories && ['expense', 'income'].map((k) => <Categories key={k} kind={k} />)}
        {user.authProvider !== 'firebase' && (
          <form className="card stack" onSubmit={(e) => update(e, 'change-password')}>
            <h2>Change password</h2>
            <label>
              Current password
              <input required name="currentPassword" type="password" autoComplete="current-password" />
            </label>
            <label>
              New password
              <input
                required
                name="newPassword"
                type="password"
                minLength={8}
                autoComplete="new-password"
              />
            </label>
            <button className="btn">Update and sign out</button>
          </form>
        )}
      </div>
    </>
  )
}
