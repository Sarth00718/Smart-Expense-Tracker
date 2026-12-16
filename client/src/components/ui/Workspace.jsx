import Skeleton from '@mui/material/Skeleton'
import { motion, useReducedMotion } from 'framer-motion'
import { createContext, useContext, useRef } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X, Wallet, ChevronRight, ChevronLeft } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
export const Workspace = createContext(null)
export const useSpace = () => useContext(Workspace)
export const inr = (v) =>
  v == null ? 'N/A' : Number(v).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })
export const dateKey = (d = new Date()) =>
  new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
export const nice = (date, options = { day: 'numeric', month: 'short' }) =>
  new Date(date).toLocaleDateString('en-IN', { ...options, timeZone: 'Asia/Kolkata' })
export const monthName = (m) => nice(m + '-01', { month: 'long', year: 'numeric' })
export function Brand() {
  return (
    <div className="brand">
      <i>
        <Wallet />
      </i>
      <span>Smart Expense</span>
    </div>
  )
}
export function State({ source }) {
  if (source.error)
    return (
      <div className="notice" role="alert">
        {source.error} {source.at && 'Last sync ' + source.at.toLocaleTimeString()}{' '}
        <button className="link" onClick={source.retry}>
          Retry
        </button>
      </div>
    )
  return source.data == null ? (
    <div className="loading" role="status" aria-label="Loading">
      <Skeleton animation="wave" width="100%" height={20} sx={{ borderRadius: 1.5, mb: 1 }} />
      <Skeleton animation="wave" width="85%" height={20} sx={{ borderRadius: 1.5, mb: 1 }} />
      <Skeleton animation="wave" width="60%" height={20} sx={{ borderRadius: 1.5 }} />
    </div>
  ) : null
}
export function Modal({ title, close, children }) {
  const prior = useRef(document.activeElement)
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content
          className="dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            prior.current?.focus()
          }}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <div className="row">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Title({ children, sub, actions }) {
  return (
    <div className="row title">
      <div>
        <h1>{children}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="flexline">{actions}</div>
    </div>
  )
}
export function useMonth() {
  const [q, set] = useSearchParams()
  const latest = dateKey().slice(0, 7)
  const m = q.get('month')
  const month = /^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(m) && m <= latest ? m : latest
  function move(delta) {
    const d = new Date(month + '-01')
    d.setUTCMonth(d.getUTCMonth() + delta)
    set({ month: d.toISOString().slice(0, 7) })
  }
  return [
    month,
    <div key="month" className="month">
      <button aria-label="Previous month" onClick={() => move(-1)}>
        <ChevronLeft />
      </button>
      {monthName(month)}
      <button aria-label="Next month" disabled={latest === month} onClick={() => move(1)}>
        <ChevronRight />
      </button>
    </div>,
  ]
}
export const route = (kind, params) => '/dashboard/' + kind + '?' + new URLSearchParams(params)
export function Progress({ percent, tone = 'budget' }) {
  const reduced = useReducedMotion()
  const baseColor = tone === 'savings' ? 'var(--savings)' : 'var(--budget)'
  return (
    <div className="track">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: Math.min(100, percent) + '%' }}
        transition={{ duration: reduced ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
        style={{
          background:
            percent > 100
              ? 'var(--bad)'
              : percent >= 85 && tone === 'budget'
                ? 'var(--gold)'
                : baseColor,
        }}
      />
    </div>
  )
}
