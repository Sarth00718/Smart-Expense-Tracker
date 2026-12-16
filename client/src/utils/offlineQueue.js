import api, { invalidate } from '../services/api'
const prefix = 'tracker.pending.v2.'
export const allowed = (path) => ['/expenses', '/income'].includes(path)
export const pending = (owner) =>
  Object.keys(localStorage)
    .filter((k) => k.startsWith(prefix + owner + '.'))
    .map((k) => JSON.parse(localStorage.getItem(k)))
    .filter((x) => x.owner === owner && allowed(x.path))
export function changeItem(item, remove = false) {
  const key = prefix + item.owner + '.' + item.id
  if (remove) localStorage.removeItem(key)
  else localStorage.setItem(key, JSON.stringify(item))
  window.dispatchEvent(new Event('queue:change'))
}
export async function submit(owner, path, data, id) {
  if (!allowed(path)) throw Error('Unsupported draft')
  try {
    if (!navigator.onLine) throw Error('Offline')
    await api.post(path, data, { headers: { 'Idempotency-Key': id } })
    invalidate()
    return 'Saved'
  } catch (e) {
    if (
      e.response ||
      e.code === 'ERR_CANCELED' ||
      (navigator.onLine && !['ERR_NETWORK', 'ECONNABORTED'].includes(e.code))
    )
      throw e
    const draft = Object.fromEntries(
      ['amount', 'description', 'date', 'paymentMode', 'category', 'source', 'tags', 'isRecurring']
        .filter((k) => data[k] != null)
        .map((k) => [k, data[k]]),
    )
    changeItem({ owner, path, data: draft, id, status: 'pending' })
    return 'Pending sync'
  }
}
const locks = new Set()
export async function sync(owner, retry = false) {
  if (locks.has(owner) || !navigator.onLine || !pending(owner).length) return
  locks.add(owner)
  try {
    const session = localStorage.token
    const me = (await api.get('/auth/me')).data.data.user
    if (me.id !== owner || localStorage.token !== session) return
    for (const item of pending(owner)) {
      if (session !== localStorage.token) break
      if (!retry && ['conflict', 'failed'].includes(item.status)) continue
      changeItem({ ...item, status: 'syncing' })
      try {
        await api.post(item.path, item.data, { headers: { 'Idempotency-Key': item.id }, session })
        changeItem(item, true)
        invalidate()
        window.dispatchEvent(new Event('queue:synced'))
      } catch (e) {
        changeItem({
          ...item,
          status: e.response?.status === 409 ? 'conflict' : e.response ? 'failed' : 'pending',
        })
        if (!e.response || [401, 429].includes(e.response.status)) break
      }
    }
  } finally {
    locks.delete(owner)
  }
}
