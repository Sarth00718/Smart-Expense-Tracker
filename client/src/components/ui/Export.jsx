import { useState } from 'react'
import { Download } from 'lucide-react'
import { Modal } from './Workspace'
import api, { explain } from '../../services/api'
export function Export({ params = {}, title = 'All transactions' }) {
  const [open, show] = useState(false),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  async function download(type) {
    wait(true)
    fail('')
    try {
      const url = { pdf: 'comprehensive-pdf', csv: 'all-csv', json: 'all', xlsx: 'all' }[type]
      const response = await api.get('/export/' + url, { params, responseType: 'blob', timeout: 60000 })
      const filename = 'statement-' + (params.month || 'filtered') + '.' + type
      if (type === 'xlsx') {
        const { utils, writeFile } = await import('xlsx')
        const data = JSON.parse(await response.data.text()),
          book = utils.book_new()
        for (const key of ['expenses', 'income']) {
          const records = data[key].map((x) => ({
            Date: new Date(x.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
            Category: x.category || x.source,
            INR: x.amount,
            Description: String(x.description || ''),
            Payment: x.paymentMode || '',
          }))
          utils.book_append_sheet(book, utils.json_to_sheet(records), key)
        }
        utils.book_append_sheet(
          book,
          utils.json_to_sheet([{ Range: data.range, ...data.summary }]),
          'Summary',
        )
        writeFile(book, filename)
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(response.data)
        a.download = filename
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      }
      show(false)
    } catch (e) {
      try {
        fail(JSON.parse(await e.response.data.text()).error)
      } catch {
        fail(explain(e))
      }
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <button className="btn" onClick={() => show(true)}>
        <Download />
        Export
      </button>
      {open && (
        <Modal title="Export statement" close={() => show(false)}>
          <p>{title} · INR · up to 10,000 entries</p>
          <div className="pair">
            {['pdf', 'csv', 'xlsx', 'json'].map((t) => (
              <button className="btn" key={t} disabled={busy} onClick={() => download(t)}>
                {t.toUpperCase()}
              </button>
            ))}
          </div>
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </>
  )
}
