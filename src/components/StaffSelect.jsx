import { useStore } from '../store'
import { ROLES } from '../roles'

// Aktif personel listesi; ustalar en üstte
export default function StaffSelect({ value, onChange, className = 'input', disabled }) {
  const { data } = useStore()
  const active = data.staff.filter((s) => s.active || s.id === value)
  const sorted = [...active].sort((a, b) => (a.role === 'usta' ? 0 : 1) - (b.role === 'usta' ? 0 : 1) || a.name.localeCompare(b.name, 'tr'))
  return (
    <select className={className} value={value || ''} onChange={(e) => onChange(e.target.value || null)} disabled={disabled}>
      <option value="">— Atanmadı —</option>
      {sorted.map((s) => (
        <option key={s.id} value={s.id}>{s.name} · {ROLES[s.role]?.label}{s.active ? '' : ' (pasif)'}</option>
      ))}
    </select>
  )
}
