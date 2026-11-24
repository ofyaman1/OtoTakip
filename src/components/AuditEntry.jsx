import { useState } from 'react'
import { ChevronDown, KeyRound, LogIn, LogOut, Pencil, Plus, RotateCcw, ShieldAlert, Trash2, Wallet } from 'lucide-react'
import { ROLES } from '../roles'

export const ACTIONS = {
  olustur: { label: 'Ekleme', icon: Plus, cls: 'bg-emerald-500/10 text-emerald-400' },
  guncelle: { label: 'Güncelleme', icon: Pencil, cls: 'bg-amber-500/10 text-amber-400' },
  sil: { label: 'Silme', icon: Trash2, cls: 'bg-red-500/10 text-red-400' },
  tahsilat: { label: 'Tahsilat', icon: Wallet, cls: 'bg-emerald-500/10 text-emerald-300' },
  giris: { label: 'Giriş', icon: LogIn, cls: 'bg-sky-500/10 text-sky-400' },
  cikis: { label: 'Çıkış', icon: LogOut, cls: 'bg-zinc-700/50 text-zinc-400' },
  giris_basarisiz: { label: 'Başarısız giriş', icon: ShieldAlert, cls: 'bg-red-500/15 text-red-400' },
  sifre: { label: 'Şifre', icon: KeyRound, cls: 'bg-violet-500/10 text-violet-400' },
  sifirla: { label: 'Sıfırlama', icon: RotateCcw, cls: 'bg-red-500/15 text-red-400' },
}

export const ENTITY_LABELS = {
  work_orders: 'İş Emri',
  customers: 'Müşteri',
  vehicles: 'Araç',
  appointments: 'Randevu',
  stock: 'Stok',
  cash: 'Kasa',
  users: 'Personel',
  auth: 'Oturum',
  shop: 'Servis',
}

export const fmtTime = (iso) => new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
export const fmtDay = (iso) => new Date(iso).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export default function AuditEntry({ e, compact = false }) {
  const [open, setOpen] = useState(false)
  const a = ACTIONS[e.action] || ACTIONS.guncelle
  const Icon = a.icon
  const hasChanges = e.changes?.length > 0

  return (
    <div className="flex gap-3 py-3">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${a.cls}`}><Icon size={15} /></span>
      <div className="min-w-0 flex-1">
        <div className="text-sm text-zinc-200">{e.summary}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-zinc-500">
          <span>{compact ? new Date(e.at).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : fmtTime(e.at)}</span>
          <span>·</span>
          <span className="text-zinc-400">{e.userName || 'Sistem'}</span>
          {e.userRole && !compact && <span>({ROLES[e.userRole]?.label || e.userRole})</span>}
          {!compact && <span className="rounded bg-zinc-800 px-1.5 text-[10px] uppercase tracking-wide">{ENTITY_LABELS[e.entity] || e.entity}</span>}
          {e.ip && <span className="font-mono text-[10px] text-zinc-600">{e.ip}</span>}
          {hasChanges && (
            <button className="inline-flex cursor-pointer items-center gap-0.5 text-red-400 hover:text-red-300" onClick={() => setOpen(!open)}>
              {e.changes.length} alan <ChevronDown size={12} className={open ? 'rotate-180' : ''} />
            </button>
          )}
        </div>
        {open && hasChanges && (
          <table className="mt-2 w-full max-w-xl overflow-hidden rounded-lg border border-zinc-800 text-xs">
            <tbody className="divide-y divide-zinc-800">
              {e.changes.map((c, i) => (
                <tr key={i}>
                  <td className="w-28 bg-zinc-950/60 px-2 py-1.5 text-zinc-500">{c.field}</td>
                  <td className="px-2 py-1.5 text-zinc-500 line-through decoration-zinc-600">{c.from}</td>
                  <td className="px-2 py-1.5 text-zinc-200">{c.to}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
