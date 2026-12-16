import { useState } from 'react'
import * as XLSX from 'xlsx'
import { Upload, FileSpreadsheet, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { Modal, inr, useSpace } from '../../ui/Workspace'
import api, { explain, invalidate } from '../../../services/api'

const CATEGORY_RULES = [
  [/swiggy|zomato|restaurant|cafe|food|blinkit|zepto|instamart|grocery|bigbasket/i, 'Food'],
  [/uber|ola|rapido|metro|fuel|petrol|diesel|irctc|rail|fastag|parking/i, 'Transport'],
  [/amazon|flipkart|myntra|ajio|mall|store|mart|shop/i, 'Shopping'],
  [/electricity|water|gas|airtel|jio|vi|broadband|wifi|rent|bill|recharge/i, 'Bills'],
  [/hospital|pharmacy|apollo|medplus|clinic|doctor|health|diagnostic/i, 'Healthcare'],
  [/netflix|spotify|prime|hotstar|bookmyshow|pvr|inox|game/i, 'Entertainment'],
  [/flight|indigo|air india|makemytrip|goibibo|hotel|oyo|airbnb/i, 'Travel'],
  [/school|college|tuition|udemy|coursera|books|exam/i, 'Education'],
]

function inferCategory(desc, type) {
  if (type === 'income') {
    if (/salary|payroll|stipend/i.test(desc)) return 'Salary'
    if (/dividend|interest|refund|cashback/i.test(desc)) return 'Investment'
    return 'Bank Credit'
  }
  for (const [pattern, cat] of CATEGORY_RULES) {
    if (pattern.test(desc)) return cat
  }
  return 'Other'
}

function inferMode(desc) {
  if (/upi|gpay|phonepe|paytm|bhim/i.test(desc)) return 'UPI'
  if (/pos|card|visa|mastercard|rupay|debit|credit/i.test(desc)) return 'Card'
  if (/neft|imps|rtgs|netbank/i.test(desc)) return 'Net Banking'
  if (/wallet/i.test(desc)) return 'Wallet'
  return 'Net Banking'
}

function normalizeDate(raw) {
  if (!raw) return ''
  if (raw instanceof Date && Number.isFinite(+raw)) {
    const y = raw.getFullYear()
    const m = String(raw.getMonth() + 1).padStart(2, '0')
    const d = String(raw.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  const s = String(raw).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/)
  if (dmy) {
    const day = dmy[1].padStart(2, '0')
    const mon = dmy[2].padStart(2, '0')
    const yr = dmy[3].length === 2 ? '20' + dmy[3] : dmy[3]
    return `${yr}-${mon}-${day}`
  }
  const parsed = new Date(s)
  if (Number.isFinite(+parsed)) {
    return parsed.toISOString().slice(0, 10)
  }
  return ''
}

function parseAmount(val) {
  if (val == null || val === '') return 0
  const cleaned = String(val).replace(/[₹,\s]/g, '')
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

function findColumn(keys, patterns) {
  return keys.find((k) => patterns.some((p) => p.test(k.trim())))
}

function parseStatementRows(rawRows) {
  if (!rawRows.length) return []
  const keys = Object.keys(rawRows[0] || {})
  const dateCol = findColumn(keys, [/^date$/i, /txn.*date/i, /transaction.*date/i, /value.*date/i, /posted/i])
  const descCol = findColumn(keys, [/desc/i, /narration/i, /particular/i, /remark/i, /detail/i, /memo/i])
  const debitCol = findColumn(keys, [/debit/i, /withdraw/i, /^dr$/i])
  const creditCol = findColumn(keys, [/credit/i, /deposit/i, /^cr$/i])
  const amountCol = findColumn(keys, [/^amount$/i, /txn.*amt/i])
  const typeCol = findColumn(keys, [/^type$/i, /dr\/cr/i, /cr\/dr/i])

  const todayStr = new Date().toISOString().slice(0, 10)
  const parsed = []

  for (let i = 0; i < rawRows.length; i++) {
    const r = rawRows[i]
    const date = normalizeDate(dateCol ? r[dateCol] : '')
    if (!date || date > todayStr) continue

    const description = String(descCol ? r[descCol] : '').trim() || 'Bank transaction'
    let type = 'expense'
    let amount = 0

    const dr = debitCol ? Math.abs(parseAmount(r[debitCol])) : 0
    const cr = creditCol ? Math.abs(parseAmount(r[creditCol])) : 0

    if (dr > 0) {
      type = 'expense'
      amount = dr
    } else if (cr > 0) {
      type = 'income'
      amount = cr
    } else if (amountCol) {
      const rawAmt = parseAmount(r[amountCol])
      if (rawAmt === 0) continue
      const typeVal = typeCol ? String(r[typeCol] || '') : ''
      if (/cr|credit|deposit|income/i.test(typeVal) || (!typeVal && rawAmt > 0 && debitCol == null && creditCol == null && /salary|credit|refund|deposit/i.test(description))) {
        type = 'income'
      } else if (rawAmt < 0) {
        type = 'expense'
      } else if (/dr|debit|withdraw/i.test(typeVal)) {
        type = 'expense'
      }
      amount = Math.abs(rawAmt)
    }

    if (amount <= 0) continue
    const label = inferCategory(description, type)
    parsed.push({
      id: i,
      selected: true,
      date,
      type,
      amount: Number(amount.toFixed(2)),
      description: description.slice(0, 200),
      category: type === 'expense' ? label : undefined,
      source: type === 'income' ? label : undefined,
      paymentMode: type === 'expense' ? inferMode(description) : undefined,
    })
  }
  return parsed.slice(0, 500)
}

export default function BankImportModal({ close }) {
  const { categories } = useSpace()
  const [rows, setRows] = useState([])
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState(false)

  const expenseCats = categories?.expense?.map((c) => c.value) || [
    'Food',
    'Transport',
    'Shopping',
    'Bills',
    'Healthcare',
    'Entertainment',
    'Travel',
    'Education',
    'Other',
  ]
  const incomeSources = categories?.income?.map((c) => c.value) || [
    'Salary',
    'Freelance',
    'Investment',
    'Bank Credit',
    'Other',
  ]

  async function handleFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    try {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array', cellDates: true })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const json = XLSX.utils.sheet_to_json(sheet, { defval: '' })
      const parsed = parseStatementRows(json)
      if (!parsed.length) {
        toast.error('No valid transactions found. Ensure columns include Date, Description, and Debit/Credit or Amount.')
      }
      setRows(parsed)
    } catch {
      toast.error('Could not read file. Upload a valid CSV or Excel (.xlsx/.xls) statement.')
    }
  }

  async function submit() {
    const selected = rows.filter((r) => r.selected)
    if (!selected.length) return
    setBusy(true)
    try {
      const res = await api.post('/bank-import/import', { entries: selected })
      const { importedExpenses, importedIncome, skippedDuplicates } = res.data
      invalidate()
      toast.success(
        `Imported ${importedExpenses} expenses and ${importedIncome} income` +
          (skippedDuplicates ? ` (${skippedDuplicates} duplicates skipped)` : ''),
      )
      close()
    } catch (err) {
      toast.error(explain(err))
    } finally {
      setBusy(false)
    }
  }

  const selectedCount = rows.filter((r) => r.selected).length

  return (
    <Modal title="Import bank statement" close={close}>
      <div className="stack">
        <p>
          Upload a CSV or Excel bank statement. Transactions are categorized automatically and
          duplicates are skipped.
        </p>
        <label className="btn" style={{ justifyContent: 'center', cursor: 'pointer' }}>
          <Upload />
          {fileName || 'Choose CSV / Excel file'}
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFile}
            style={{ display: 'none' }}
          />
        </label>

        {rows.length > 0 && (
          <>
            <div className="row" style={{ fontSize: 13 }}>
              <span className="flexline">
                <FileSpreadsheet />
                <b>{rows.length} rows detected</b>
              </span>
              <span>{selectedCount} selected</span>
            </div>
            <div style={{ maxHeight: 280, overflow: 'auto', border: '1px solid var(--edge)', borderRadius: 12 }}>
              <table>
                <thead>
                  <tr>
                    <th />
                    <th>Date</th>
                    <th>Description</th>
                    <th>Category</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, idx) => (
                    <tr key={r.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={r.selected}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x)),
                            )
                          }
                        />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{r.date}</td>
                      <td>
                        <div style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {r.description}
                        </div>
                      </td>
                      <td>
                        <select
                          className="slim"
                          value={r.type === 'income' ? r.source : r.category}
                          onChange={(e) => {
                            const val = e.target.value
                            setRows((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? r.type === 'income'
                                    ? { ...x, source: val }
                                    : { ...x, category: val }
                                  : x,
                              ),
                            )
                          }}
                        >
                          {(r.type === 'income' ? incomeSources : expenseCats).map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className={r.type === 'income' ? 'good' : 'warn'} style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {r.type === 'income' ? '+' : '−'}
                        {inr(r.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="btn primary" disabled={busy || !selectedCount} onClick={submit}>
              <CheckCircle2 />
              {busy ? 'Importing…' : `Import ${selectedCount} transactions`}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}
