import axios from 'axios'
const base = (import.meta.env?.VITE_API_URL || 'http://localhost:5000/api').trim().replace(/\/+$/, '')
const api = axios.create({ baseURL: base.endsWith('/api') ? base : base + '/api', timeout: 16000 })
const active = new Map()
let epoch = 0
export function invalidate() {
  active.clear()
  epoch++
  window.dispatchEvent(new Event('ledger:refresh'))
}
export function clearSession(expired = false) {
  for (const key of Object.keys(sessionStorage))
    if (key.startsWith('tracker.labels.')) sessionStorage.removeItem(key)
  for (const key of ['user', 'token', 'authMethod', 'biometricEmail', 'biometricCredentialId'])
    localStorage.removeItem(key)
  active.clear()
  epoch++
  window.dispatchEvent(new CustomEvent('auth:unauthorized', { detail: expired }))
}
export const explain = (e) =>
  e.response?.data?.error ||
  (e.code === 'ERR_NETWORK' ? 'Connection lost. Check your network.' : e.message || 'Please try again')
api.interceptors.request.use((c) => {
  if (!c.url.startsWith('/') || c.url.startsWith('//')) throw Error('Use local API paths')
  const token = localStorage.token
  if (c.session !== undefined && c.session !== (token || '')) throw new axios.CanceledError()
  c.session = token || ''
  if (token) c.headers.Authorization = 'Bearer ' + token
  return c
})
api.interceptors.response.use(
  (r) => {
    if (r.config.session !== (localStorage.token || '')) throw new axios.CanceledError()
    return r
  },
  async (e) => {
    const c = e.config
    if (!c || axios.isCancel(e) || c.signal?.aborted || c.session !== (localStorage.token || ''))
      throw e
    const status = e.response?.status
    if (status === 401 && c.session && !c.url.startsWith('/auth/login')) clearSession(true)
    if (c.method === 'get' && !c.retried && (!status || status === 429 || status >= 500)) {
      const seconds = e.response?.headers?.['retry-after']
      const delay =
        seconds == null
          ? 500
          : /^\d+$/.test(seconds)
            ? +seconds * 1000
            : Date.parse(seconds) - Date.now()
      if (delay >= 0 && delay <= 4000) {
        await new Promise((r) => setTimeout(r, delay))
        if (!c.signal?.aborted && c.session === (localStorage.token || ''))
          return api({ ...c, retried: true })
      }
    }
    throw e
  },
)
export function read(url, params = {}) {
  const key = JSON.stringify([epoch, localStorage.user, 'get', url, Object.entries(params).sort()])
  if (!active.has(key)) {
    const promise = api
      .get(url, { params })
      .then((r) => r.data)
      .finally(() => active.delete(key))
    active.set(key, promise)
  }
  return active.get(key)
}
export default api
