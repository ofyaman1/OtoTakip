import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, Wrench } from 'lucide-react'

export function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${className}`}>
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-red-500 to-red-700 shadow-lg shadow-red-900/40">
        <Wrench size={17} className="text-white" />
      </span>
      <span className="text-lg">
        Oto<span className="text-red-500">Takip</span>
      </span>
    </span>
  )
}

// Açık pencereler yığını: iç içe pencerede Esc yalnızca en üsttekini kapatır
const modalStack = []

export function Modal({ open, onClose, title, children, wide = false }) {
  useEffect(() => {
    if (!open) return
    const me = {}
    modalStack.push(me)
    const onKey = (e) => e.key === 'Escape' && modalStack.at(-1) === me && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      modalStack.splice(modalStack.indexOf(me), 1)
    }
  }, [open, onClose])
  if (!open) return null
  // Doğrudan body'ye çizilir: iç içe pencerede üst pencerenin bulanık arka planı (backdrop-filter) konumu bozmasın
  return createPortal(
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        className={`card mt-10 w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} bg-zinc-900 shadow-2xl`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h3 className="font-bold">{title}</h3>
          <button className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function Badge({ map, value }) {
  const s = map[value] || { label: value, cls: '' }
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.cls}`}>{s.label}</span>
}

export function PageHeader({ title, desc, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {desc && <p className="mt-1 text-sm text-zinc-400">{desc}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

export function Field({ label, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  )
}

export function Empty({ children }) {
  return <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">{children}</div>
}

export function Stat({ icon: Icon, label, value, hint, tone = 'red' }) {
  const tones = {
    red: 'bg-red-500/10 text-red-400',
    amber: 'bg-amber-500/10 text-amber-400',
    emerald: 'bg-emerald-500/10 text-emerald-400',
    sky: 'bg-sky-500/10 text-sky-400',
  }
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-zinc-400">{label}</span>
        <span className={`grid h-9 w-9 place-items-center rounded-lg ${tones[tone]}`}>
          <Icon size={18} />
        </span>
      </div>
      <div className="mt-3 text-2xl font-extrabold">{value}</div>
      {hint && <div className="mt-1 text-xs text-zinc-500">{hint}</div>}
    </div>
  )
}
