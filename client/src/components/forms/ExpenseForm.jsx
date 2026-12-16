import { useState, useEffect, useRef } from 'react'
import { Mic, ScanLine } from 'lucide-react'
import toast from 'react-hot-toast'
import api, { invalidate, explain } from '../../services/api'
import { submit } from '../../utils/offlineQueue'
import { useAuth } from '../../context/AuthContext'
import { dateKey, useSpace, inr } from '../ui/Workspace'
export const modes = ['Cash', 'UPI', 'Card', 'Wallet', 'Net Banking', 'Other']
export function Amount({ value, onChange, label = 'Amount (₹)', autoFocus = false }) {
  return (
    <label>
      {label}
      <input
        autoFocus={autoFocus}
        name="amount"
        placeholder="0.00"
        inputMode="decimal"
        required
        pattern="[0-9]{1,8}(\.[0-9]{1,2})?"
        title="Enter rupees with up to two decimal places"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
export default function Entry({ kind: initial, item, mode, close }) {
  const { user } = useAuth(),
    { categories } = useSpace()
  const [kind, type] = useState(initial),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [hint, setHint] = useState(''),
    [scan, show] = useState(mode === 'scan'),
    [voice, talk] = useState(false)
  const [id] = useState(
    () =>
      crypto.randomUUID?.() ||
      Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
        n.toString(16).padStart(2, '0'),
      ).join(''),
  )
  const [draft, set] = useState({
    amount: item.amount ?? '',
    date: item.date ? dateKey(item.date) : dateKey(),
    category: item.category || categories.expense[0]?.value,
    source: item.source || categories.income[0]?.value,
    paymentMode: item.paymentMode || localStorage.getItem('mode.' + user.id) || 'UPI',
    description: item.description || '',
    tags: item.tags?.join(', ') || '',
  })
  const input = useRef(),
    recognizer = useRef(),
    seen = useRef('')
  useEffect(() => () => recognizer.current?.abort(), [])
  const field = kind === 'expense' ? 'category' : 'source'
  const choices = categories[kind].map((x) => x.value)
  if (!choices.includes(draft[field]) && draft[field]) choices.unshift(draft[field])
  const update = (v) => set((old) => ({ ...old, ...v }))
  const bind = (k) => ({ value: draft[k] || '', onChange: (e) => update({ [k]: e.target.value }) })
  async function save(e) {
    e.preventDefault()
    if (busy) return
    wait(true)
    fail('')
    try {
      const { date, amount, description, category, source, paymentMode, tags } = draft
      if (!(+amount > 0 && +amount <= 10000000)) throw Error('Use an amount above zero up to ₹1 crore.')
      const data = {
        date,
        amount,
        description,
        ...(kind === 'income'
          ? { source }
          : {
              category,
              paymentMode,
              tags: tags
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean),
            }),
      }
      const path = kind === 'expense' ? '/expenses' : '/income'
      let message = 'Updated'
      if (item._id) {
        await api.put(path + '/' + item._id, { ...data, updatedAt: item.updatedAt })
        invalidate()
      } else message = await submit(user.id, path, data, id)
      if (kind === 'expense') localStorage.setItem('mode.' + user.id, paymentMode)
      toast.success(message)
      close()
    } catch (err) {
      fail(explain(err))
    } finally {
      wait(false)
    }
  }
  function review(r) {
    update({
      amount: r.amount || '',
      description: r.vendor || r.description || '',
      category: choices.includes(r.category) ? r.category : draft.category,
      ...(/^\d{4}-\d\d-\d\d/.test(r.date) ? { date: r.date.slice(0, 10) } : {}),
    })
    setHint('Draft only. Check the amount, category and date before saving.')
  }
  async function upload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    fail('')
    wait(true)
    try {
      if (file.size > 5242880 || !['image/jpeg', 'image/png'].includes(file.type))
        throw Error('Choose a JPEG or PNG under 5 MB.')
      const fingerprint = Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())),
      ).join('-')
      if (seen.current === fingerprint) throw Error('This receipt is already in the editor.')
      const form = new FormData()
      form.append('receipt', file)
      const response = await api.post('/receipts/scan', form, { timeout: 55000 })
      review(response.data.parsedData)
      seen.current = fingerprint
    } catch (err) {
      fail(explain(err))
    } finally {
      wait(false)
    }
  }
  function listen() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition) return fail('Voice recognition is unavailable here. Type the details instead.')
    const r = new Recognition()
    recognizer.current = r
    r.lang = 'en-IN'
    r.onresult = (ev) => {
      if (input.current) {
        input.current.value = ev.results[0][0].transcript
      }
    }
    r.onerror = () => fail('Voice unavailable. Allow microphone access or type below.')
    try {
      r.start()
    } catch {
      fail('Microphone is busy. Try again.')
    }
  }
  return (
    <form className="stack" onSubmit={save}>
      {!item._id && (
        <div className="tabs">
          {['expense', 'income'].map((k) => (
            <button
              key={k}
              type="button"
              disabled={busy}
              className={kind === k ? 'on' : ''}
              onClick={() => type(k)}
            >
              {k === 'expense' ? 'Expense' : 'Income'}
            </button>
          ))}
        </div>
      )}
      <Amount value={draft.amount} onChange={(amount) => update({ amount })} autoFocus />
      <div className="pair">
        <label>
          {kind === 'expense' ? 'Category' : 'Source'}
          <select required {...bind(field)}>
            {choices.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input type="date" required max={dateKey()} {...bind('date')} />
        </label>
      </div>
      <label>
        Description
        <input placeholder="What was this for?" maxLength={500} {...bind('description')} />
      </label>
      {kind === 'expense' && (
        <>
          <div className="pair">
            <label>
              Payment
              <select {...bind('paymentMode')}>
                {modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Tags
              <input placeholder="Comma separated" {...bind('tags')} />
            </label>
          </div>
          {!item._id && (
            <>
              <div className="flexline">
                <button className="link" type="button" onClick={() => show(!scan)}>
                  <ScanLine /> Scan receipt
                </button>
                <button type="button" className="link" onClick={() => talk(!voice)}>
                  <Mic /> Voice entry
                </button>
              </div>
              {scan && (
                <label>
                  Receipt · PNG or JPEG
                  <input type="file" disabled={busy} accept="image/jpeg,image/png" onChange={upload} />
                </label>
              )}
              {voice && (
                <>
                  <label>
                    Spoken expense
                    <input ref={input} placeholder="Spent 250 on lunch" />
                  </label>
                  <div className="flexline">
                    <button className="btn" type="button" onClick={listen}>
                      Record
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={async () => {
                        try {
                          review(
                            (await api.post('/voice/parse', { transcript: input.current.value })).data
                              .data,
                          )
                        } catch (e) {
                          fail(explain(e))
                        }
                      }}
                    >
                      Review text
                    </button>
                  </div>
                </>
              )}
              {hint && <p role="status">{hint}</p>}
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>
        {busy
          ? 'Processing…'
          : (item._id ? 'Update ' : 'Save ') +
            kind +
            (+draft.amount > 0 ? ' · ' + inr(+draft.amount) : '')}
      </button>
    </form>
  )
}
