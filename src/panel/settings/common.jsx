import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { useStore } from '../../store'

// Açma/kapama düğmesi
export function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition disabled:opacity-50 ${checked ? 'bg-red-600' : 'bg-zinc-700'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-5.5' : 'left-0.5'}`} />
    </button>
  )
}

export function SectionTitle({ title, desc, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
        {desc && <p className="mt-1 max-w-2xl text-sm text-zinc-400">{desc}</p>}
      </div>
      <div className="flex gap-2">{children}</div>
    </div>
  )
}

export function Row({ label, hint, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4 last:border-0">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-zinc-500">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

/**
 * Bir ayar anahtarını (muhasebe, durumlar, ...) düzenlemek için yerel taslak tutar.
 * Kaydedilmemiş değişiklik yoksa sunucudaki güncel değer taslağa yansır.
 */
export function useConfigDraft(key) {
  const { data, call } = useStore()
  const server = data.config[key]
  const [draft, setDraft] = useState(server)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(server)

  useEffect(() => {
    if (!dirty) setDraft(server)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server])

  const update = (v) => { setDraft(v); setSaved(false) }
  const save = async () => {
    setBusy(true)
    const r = await call(`/config/${key}`, { method: 'PUT', body: draft })
    setBusy(false)
    if (r) {
      setDraft(r.data.config[key])
      setSaved(true)
    }
  }
  return { draft, update, save, dirty, busy, saved, reset: () => update(server) }
}

export function SaveBar({ dirty, busy, saved, onSave, onReset, label = 'Kaydet' }) {
  return (
    <div className="sticky bottom-4 z-10 mt-6 flex items-center justify-end gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/95 px-4 py-3 backdrop-blur">
      {saved && !dirty && <span className="text-sm text-emerald-400">Kaydedildi</span>}
      {dirty && <span className="text-sm text-amber-300">Kaydedilmemiş değişiklikler var</span>}
      {dirty && onReset && <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>Vazgeç</button>}
      <button type="button" className="btn btn-primary" disabled={!dirty || busy} onClick={onSave}><Save size={16} /> {busy ? 'Kaydediliyor…' : label}</button>
    </div>
  )
}
