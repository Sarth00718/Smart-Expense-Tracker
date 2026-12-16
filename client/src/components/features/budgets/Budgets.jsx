import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  Title,
  State,
  useMonth,
  useSpace,
  Modal,
  Progress,
  inr,
  dateKey,
  route,
} from '../../ui/Workspace'
import { Amount, modes } from '../../forms/ExpenseForm'
import { useData } from '../../../hooks/useData'
import api, { invalidate, explain } from '../../../services/api'
function Editor({ tab, row, close }) {
  const { categories } = useSpace()
  const [amount, change] = useState(row.budget ?? (row.topUp ? '' : (row.target ?? ''))),
    [kind, choose] = useState('expense'),
    [preview, set] = useState(null),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const field = kind === 'expense' ? 'category' : 'source'
  const schedule = tab === 'schedules'
  async function save(e) {
    e.preventDefault()
    wait(true)
    fail('')
    const data = Object.fromEntries(new FormData(e.target))
    try {
      if (tab === 'budgets')
        await api.post('/budgets', { category: row.category || data.category, monthlyBudget: amount })
      else if (tab === 'goals') {
        if (row.topUp) await api.post('/goals/' + row.id + '/contributions', { amount })
        else {
          const payload = { name: data.name, deadline: data.deadline || null, targetAmount: amount }
          if (row.id) await api.put('/goals/' + row.id, { ...payload, updatedAt: row.updatedAt })
          else await api.post('/goals', { ...payload, currentAmount: data.initial || 0 })
        }
      } else if (!preview) {
        set((await api.post('/schedules/preview', { ...data, kind })).data.upcoming)
        return
      } else await api.post('/schedules', { ...data, kind, confirm: true })
      invalidate()
      toast.success('Saved')
      close()
    } catch (e) {
      fail(explain(e))
    } finally {
      wait(false)
    }
  }
  return (
    <form className="stack" onSubmit={save} onChange={() => set(null)}>
      {schedule && (
        <label>
          Type
          <select value={kind} onChange={(e) => choose(e.target.value)}>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </label>
      )}
      {tab === 'goals' ? (
        !row.topUp && (
          <label>
            Goal name
            <input name="name" defaultValue={row.name} required maxLength={80} />
          </label>
        )
      ) : (
        <label>
          {kind === 'expense' ? 'Category' : 'Source'}
          <select name={field} key={kind} defaultValue={row.category} disabled={!!row._id} required>
            {categories?.[kind]?.map((c) => (
              <option key={c.value}>{c.value}</option>
            ))}
          </select>
        </label>
      )}
      <Amount
        label={
          (row.topUp
            ? 'Contribution'
            : tab === 'goals'
              ? 'Target'
              : schedule
                ? 'Amount'
                : 'Monthly limit') + ' (₹)'
        }
        value={amount}
        onChange={change}
      />
      {tab === 'goals' && !row.topUp && (
        <>
          {!row.id && (
            <label>
              Already saved (₹)
              <input name="initial" inputMode="decimal" />
            </label>
          )}
          <label>
            Deadline (optional)
            <input type="date" name="deadline" defaultValue={row.deadline?.slice(0, 10)} />
          </label>
        </>
      )}
      {schedule && (
        <>
          <label>
            Description
            <input name="description" maxLength={500} />
          </label>
          {kind === 'expense' && (
            <label>
              Payment
              <select name="paymentMode">
                {modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Frequency
            <select name="frequency">
              {['monthly', 'weekly', 'yearly'].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <div className="pair">
            <label>
              First due date
              <input type="date" name="start" min={dateKey()} required />
            </label>
            <label>
              End date (optional)
              <input type="date" name="end" />
            </label>
          </div>
          {preview && (
            <p>Next dates · {preview.join(', ')}. Entries post when the server runner executes.</p>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>
        {schedule ? (preview ? 'Activate schedule' : 'Preview dates') : 'Save'}
      </button>
    </form>
  )
}
function Recommendations({ edit }) {
  const state = useData('/budget-recommendations')
  return (
    <section className="card">
      <h2>Suggested monthly limits</h2>
      <State source={state} />
      <p>Based on your historical spending. Review before applying.</p>
      {state.data?.recommendations?.map((x) => (
        <div className="line row" key={x.category}>
          {x.category}
          <button
            className="link"
            onClick={() => edit({ category: x.category, budget: x.recommendedAmount })}
          >
            Review {inr(x.recommendedAmount)}
          </button>
        </div>
      ))}
      {state.data?.message}
    </section>
  )
}
export default function Plans({ tab }) {
  const [month, picker] = useMonth(),
    [row, edit] = useState(null),
    [tips, toggle] = useState(false)
  const budget = tab === 'budgets',
    goals = tab === 'goals',
    name = budget ? 'budget' : goals ? 'goal' : 'schedule'
  const state = useData('/' + tab, budget ? { month } : {})
  const rows = state.data?.[tab] || state.data
  async function action(x, status) {
    if (
      (!status || status === 'stopped') &&
      !confirm(
        'Permanently ' +
          (status ? 'stop ' : 'delete ') +
          (x.name || x.category || x.template?.description || name) +
          '? Posted entries stay unchanged.',
      )
    )
      return
    try {
      if (status) await api.patch('/schedules/' + x._id, { status })
      else await api.delete('/' + tab + '/' + (budget ? encodeURIComponent(x.category) : x.id))
      invalidate()
    } catch (e) {
      toast.error(explain(e))
    }
  }
  return (
    <>
      <Title
        sub={
          budget
            ? 'Monthly limits repeat across months.'
            : goals
              ? 'Contributions track savings separately from expenses.'
              : 'Scheduled entries appear in totals only after posting.'
        }
        actions={
          <>
            {budget && picker}
            <button className="btn primary" onClick={() => edit({})}>
              <Plus />
              Add {name}
            </button>
          </>
        }
      >
        {budget ? 'Budgets' : goals ? 'Savings goals' : 'Recurring transactions'}
      </Title>
      <State source={state} />
      {rows?.length === 0 && (
        <button className="card empty" onClick={() => edit({})}>
          Create your first {name} <Plus />
        </button>
      )}
      <div className="tiles">
        {rows?.map((x) => (
          <section key={x.id || x._id} className="card">
            {x.template ? (
              <>
                <h2>{x.template.description || x.template.category || x.template.source}</h2>
                <p>
                  {x.kind} · {x.frequency} · {x.status}
                </p>
                <strong>{inr(x.template.amount)}</strong>
                {x.status !== 'stopped' && (
                  <>
                    <p>
                      {x.status === 'active' ? 'Next due' : 'Paused at'} · {x.next}
                    </p>
                    <div className="flexline">
                      <button
                        className="btn"
                        onClick={() => action(x, x.status === 'paused' ? 'active' : 'paused')}
                      >
                        {x.status === 'paused' ? 'Resume' : 'Pause'}
                      </button>
                      <button className="link warn" onClick={() => action(x, 'stopped')}>
                        Stop
                      </button>
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="row">
                  <h2>{x.category || x.name}</h2>
                  <div className="flexline">
                    <button aria-label="Edit" className="icon" onClick={() => edit(x)}>
                      <Pencil />
                    </button>
                    <button aria-label="Delete" className="icon" onClick={() => action(x)}>
                      <Trash2 />
                    </button>
                  </div>
                </div>
                <p>
                  <b>{inr(x.spent ?? x.current)}</b> of {inr(x.budget ?? x.target)}
                </p>
                <Progress percent={x.percentage} tone={budget ? 'budget' : 'savings'} />
                <p className={budget && x.percentage >= 80 ? 'warn' : ''}>
                  {x.percentage}% ·{' '}
                  {x.over
                    ? inr(x.over) + ' over budget'
                    : x.remaining
                      ? inr(x.remaining) + ' remaining'
                      : budget
                        ? 'At limit'
                        : 'Goal reached'}
                </p>
                {budget ? (
                  <Link className="link" to={route('expenses', { month, category: x.category })}>
                    View spending →
                  </Link>
                ) : (
                  <>
                    {x.deadline && (
                      <small>
                        Due {dateKey(x.deadline)} · {inr(x.neededPerDay)} per day
                      </small>
                    )}
                    <button className="btn" onClick={() => edit({ ...x, topUp: true })}>
                      Add contribution
                    </button>
                    {x.contributions.length > 0 && (
                      <details>
                        <summary>Contribution history</summary>
                        {x.contributions.map((c) => (
                          <p key={c._id}>
                            {dateKey(c.date)} · {inr(c.amount)}
                          </p>
                        ))}
                      </details>
                    )}
                  </>
                )}
              </>
            )}
          </section>
        ))}
      </div>
      {budget && (
        <>
          <button className="link" onClick={() => toggle(!tips)}>
            {tips ? 'Hide' : 'View'} recommendations
          </button>
          {tips && <Recommendations edit={edit} />}
        </>
      )}
      {row && (
        <Modal
          title={
            row.topUp ? 'Contribute to ' + row.name : (row._id || row.id ? 'Edit ' : 'New ') + name
          }
          close={() => edit(null)}
        >
          <Editor row={row} tab={tab} close={() => edit(null)} />
        </Modal>
      )}
    </>
  )
}
