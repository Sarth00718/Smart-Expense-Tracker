import { useEffect, useState } from 'react'
import { read, explain } from '../services/api'
export function useData(path, params = {}) {
  const key = JSON.stringify([path, params])
  const [state, set] = useState({}),
    [tick, bump] = useState(0)
  useEffect(() => {
    let current = true
    const [url, query] = JSON.parse(key)
    if (!url) return
    function retry() {
      bump((v) => v + 1)
    }
    read(url, query)
      .then((data) => {
        if (current) set({ key, data, at: new Date() })
      })
      .catch((e) => {
        if (current) set((old) => ({ ...(old.key === key ? old : {}), key, error: explain(e) }))
      })
    window.addEventListener('ledger:refresh', retry)
    window.addEventListener('online', retry)
    return () => {
      current = false
      window.removeEventListener('ledger:refresh', retry)
      window.removeEventListener('online', retry)
    }
  }, [key, tick])
  return { ...(state.key === key ? state : {}), retry: () => bump((v) => v + 1) }
}
