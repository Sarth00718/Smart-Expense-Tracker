import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Pencil, Trash2, Plus, SlidersHorizontal, ChevronLeft, ChevronRight, Landmark } from 'lucide-react'
import BankImportModal from './BankImportModal'
import toast from 'react-hot-toast'
import { State, Title, useSpace, dateKey, inr, nice, route, Modal } from '../../ui/Workspace'
import { Export } from '../../ui/Export'
import { useData } from '../../../hooks/useData'
import api, { explain, invalidate } from '../../../services/api'
import { modes } from '../../forms/ExpenseForm'
import { CategoryIcon } from '../dashboard/DashboardHome'
function restore(filters) {
  if (filters.view != null) return filters.view
  const { categories, paymentModes, tags, searchText, dateRange, amountRange } = filters
  const legacy = {
    categories: categories?.join(','),
    paymentModes: paymentModes?.join(','),
    tags: tags?.join(','),
    q: searchText,
    startDate: dateRange?.start?.slice(0, 10),
    endDate: dateRange?.end?.slice(0, 10),
    minAmount: amountRange?.min,
    maxAmount: amountRange?.max,
  }
  return Object.fromEntries(Object.entries(legacy).filter(([, v]) => v != null && v !== ''))
}
function range(q) {
  if (!q.month) return q
  const d = new Date(q.month + '-01')
  if (!Number.isFinite(+d)) return {}
  d.setUTCMonth(d.getUTCMonth() + 1, 0)
  return { ...q, startDate: q.month + '-01', endDate: d.toISOString().slice(0, 10), page: q.page }
}
export default function Ledger({ kind }) {
  const expense = kind === 'expense',
    path = expense ? 'expenses' : 'income',
    field = expense ? 'category' : 'source'
  const [params, set] = useSearchParams(),
    { categories, open } = useSpace()
  const raw = range(Object.fromEntries(params))
  const q = Object.fromEntries(
    Object.entries(raw).filter(
      ([k, v]) =>
        v &&
        [
          field,
          'categories',
          'paymentModes',
          'tags',
          'page',
          'q',
          'startDate',
          'endDate',
          'minAmount',
          'maxAmount',
          'paymentMode',
          'sort',
        ].includes(k),
    ),
  )
  const { page = '1', ...filters } = q
  const source = useData('/' + path, q),
    saved = useData('/filters')
  const rows = source.data?.data,
    meta = source.data?.pagination
  const [show, toggle] = useState(false),
    [target, ask] = useState(null),
    [deleting, wait] = useState(false),
    [selected, pick] = useState([])
  const [smart, setSmart] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [text, write] = useState(q.q || '')
  const key = params.toString()
  useEffect(() => {
    pick([])
    write(new URLSearchParams(key).get('q') || '')
  }, [key])
  useEffect(() => {
    if (meta && meta.page > Math.max(1, meta.pages))
      set({ ...filters, page: String(meta.pages || 1) }, { replace: true })
  }, [meta, filters, set])
  function apply(changes) {
    set(Object.fromEntries(Object.entries({ ...filters, ...changes }).filter(([, v]) => v)))
  }
  const bind = (k) => ({ value: filters[k] || '', onChange: (e) => apply({ [k]: e.target.value }) })
  async function save() {
    const name = prompt('Name this filter')
    if (!name?.trim()) return
    try {
      await api.post('/filters', {
        name,
        filters: { kind, view: new URLSearchParams(filters).toString() },
      })
      saved.retry()
    } catch (e) {
      toast.error(explain(e))
    }
  }
  async function remove() {
    wait(true)
    try {
      if (target.filter) await api.delete('/filters/' + target.filter)
      else if (target.ids.length > 1)
        await api.post('/' + path + '/bulk-remove', { ids: target.ids, confirm: true })
      else await api.delete('/' + path + '/' + target.ids[0])
      pick([])
      ask(null)
      toast.success('Deleted')
    } catch (e) {
      toast.error(explain(e))
    } finally {
      invalidate()
      wait(false)
    }
  }
  const labels = categories?.[kind]?.map((x) => x.value) || []
  const other = { ...filters }
  delete other[field]
  delete other.paymentMode
  delete other.categories
  delete other.paymentModes
  delete other.tags
  return (
    <>
      <Title
        sub="Search and manage posted entries"
        actions={
          <>
            <Export
              params={{ ...filters, kind }}
              title={(meta?.total ?? 'Filtered') + ' ' + kind + ' entries'}
            />
            <button className="btn" onClick={() => setImportOpen(true)}>
              <Landmark />
              Import bank
            </button>
            <button className="btn primary" onClick={() => open(kind)}>
              <Plus />
              Add {kind}
            </button>
          </>
        }
      >
        Transactions
      </Title>
      <section className="card">
        <div className="row">
          <div className="tabs">
            <Link className={expense ? 'on' : ''} to={route('expenses', expense ? filters : other)}>
              Expenses
            </Link>
            <Link className={!expense ? 'on' : ''} to={route('income', !expense ? filters : other)}>
              Income
            </Link>
          </div>
          <b>{meta?.total ?? '…'} results</b>
        </div>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault()
            apply({ q: text.trim() })
          }}
        >
          <input
            type="search"
            aria-label="Search transactions"
            placeholder={'Search description or ' + field}
            value={text}
            onChange={(e) => {
              write(e.target.value)
              if (!e.target.value) apply({ q: '' })
            }}
          />
          <button className="btn">Search</button>
          <button className="btn" type="button" onClick={() => toggle(!show)}>
            <SlidersHorizontal />
            Filters
          </button>
          <select className="slim" aria-label="Sort transactions" {...bind('sort')}>
            <option value="">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest first</option>
            <option value="lowest">Lowest first</option>
          </select>
        </form>
        {show && (
          <div className="filters">
            <label>
              From
              <input type="date" {...bind('startDate')} />
            </label>
            <label>
              Through
              <input type="date" {...bind('endDate')} />
            </label>
            <label>
              {expense ? 'Category' : 'Source'}
              <select {...bind(field)}>
                <option value="">All</option>
                {[...new Set([...labels, filters[field]])].filter(Boolean).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {expense && (
              <label>
                Payment
                <select {...bind('paymentMode')}>
                  <option value="">Any</option>
                  {modes.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            )}
            {['minAmount', 'maxAmount'].map((k, i) => (
              <label key={k}>
                {i ? 'Maximum' : 'Minimum'} ₹<input type="number" min="0" step=".01" {...bind(k)} />
              </label>
            ))}
            {expense && (
              <label>
                Tags
                <input placeholder="Comma separated" {...bind('tags')} />
              </label>
            )}
            <button className="link" onClick={save}>
              Save filter
            </button>
            {expense && (
              <button
                disabled={!text.trim()}
                className="link"
                onClick={async () => {
                  try {
                    setSmart((await api.post('/expenses/search', { query: text })).data)
                  } catch (e) {
                    toast.error(explain(e))
                  }
                }}
              >
                Search in plain English
              </button>
            )}
            <State source={saved} />
            {saved.data
              ?.filter((f) => (f.filters?.kind || 'expense') === kind)
              .map((f) => (
                <div className="flexline" key={f._id}>
                  <button className="link" onClick={() => set(restore(f.filters || {}))}>
                    {f.name}
                  </button>
                  <button
                    className="icon"
                    aria-label="Delete filter"
                    onClick={() => ask({ filter: f._id, label: 'saved filter “' + f.name + '”' })}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
          </div>
        )}
        {!!Object.keys(filters).length && (
          <div className="flexline chips">
            {Object.entries(filters).map(([k, v]) => (
              <button key={k} className="tag" onClick={() => apply({ [k]: '' })}>
                {k} · {v} ×
              </button>
            ))}
            <button className="link" onClick={() => set({})}>
              Reset
            </button>
          </div>
        )}
        {selected.length > 0 && (
          <button
            className="link warn"
            onClick={() =>
              ask({
                ids: selected,
                label: selected.length + ' selected ' + kind + ' entries on this page',
              })
            }
          >
            Delete selected ({selected.length})
          </button>
        )}
        <State source={source} />
        {rows?.length === 0 && (
          <div className="empty">
            No matching entries.{' '}
            <button
              className="link"
              onClick={() => (Object.keys(filters).length ? set({}) : open(kind))}
            >
              {Object.keys(filters).length ? 'Clear filters' : 'Create one'}
            </button>
          </div>
        )}
        {rows?.length > 0 && (
          <div className="ledgerHead">
            <span>Description and date</span>
            <span>Amount</span>
            <span>Actions</span>
          </div>
        )}
        {rows?.map((x) => (
          <div className="line ledger" key={x._id}>
            <input
              type="checkbox"
              aria-label={'Select ' + (x.description || x[field])}
              checked={selected.includes(x._id)}
              onChange={(e) =>
                pick(e.target.checked ? [...selected, x._id] : selected.filter((id) => id !== x._id))
              }
            />
            <CategoryIcon name={x[field]} />
            <div className="grow">
              <b>{x.description || x[field]}</b>
              <small>
                {nice(x.date, { dateStyle: 'medium' })} · {x[field]} {x.paymentMode}{' '}
                {x.isRecurring ? '· Recurring' : ''}
              </small>
            </div>
            <b className={expense ? '' : 'good'}>
              {expense ? '−' : '+'}
              {inr(x.amount)}
            </b>
            <div>
              <button className="icon" aria-label="Edit" onClick={() => open(kind, x)}>
                <Pencil />
              </button>
              <button
                className="icon"
                aria-label="Delete"
                onClick={() =>
                  ask({
                    ids: [x._id],
                    label:
                      (x.description || x[field]) + ' · ' + inr(x.amount) + ' · ' + dateKey(x.date),
                  })
                }
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ))}
        {meta?.pages > 1 && (
          <div className="flexline pager">
            <button className="btn" disabled={+page <= 1} onClick={() => apply({ page: +page - 1 })}>
              <ChevronLeft />
              Previous
            </button>
            {page} / {meta.pages}
            <button
              className="btn"
              disabled={+page >= meta.pages}
              onClick={() => apply({ page: +page + 1 })}
            >
              Next
              <ChevronRight />
            </button>
          </div>
        )}
      </section>
      {smart && (
        <Modal title="Expense search" close={() => setSmart(null)}>
          <p>
            {smart.query} · {smart.count} matches · {inr(smart.total)}
          </p>
          {smart.count > 500 && (
            <small>Showing the most recent 500. Narrow the search to see more.</small>
          )}
          {smart.results.map((r) => (
            <div className="row line" key={r._id}>
              {dateKey(r.date)} · {r.description || r.category}
              <b>{inr(r.amount)}</b>
            </div>
          ))}
        </Modal>
      )}
      {target && (
        <Modal title="Confirm deletion" close={() => ask(null)}>
          <p>Delete {target.label}? This cannot be undone.</p>
          <button className="btn danger" disabled={deleting} onClick={remove}>
            Confirm delete
          </button>
        </Modal>
      )}
      {importOpen && <BankImportModal close={() => setImportOpen(false)} />}
    </>
  )
}
