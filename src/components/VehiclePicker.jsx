import { useState } from 'react'
import { useStore } from '../store'
import { normalizePlate } from '../utils'
import { Field } from './ui'

// Müşteri + araç seçici. Plaka yazarak da hızlı seçim yapılabilir.
export default function VehiclePicker({ customerId, vehicleId, onChange }) {
  const { data } = useStore()
  const [plate, setPlate] = useState('')
  const vehicles = data.vehicles.filter((v) => v.customerId === customerId)

  const findPlate = (val) => {
    setPlate(val)
    const p = normalizePlate(val).replace(/\s/g, '')
    if (p.length < 4) return
    const v = data.vehicles.find((x) => x.plate.replace(/\s/g, '') === p)
    if (v) onChange({ customerId: v.customerId, vehicleId: v.id })
  }

  return (
    <div className="space-y-3">
      <Field label="Plaka ile hızlı bul">
        <input className="input font-mono uppercase" placeholder="ör. 34 KRM 214" value={plate} onChange={(e) => findPlate(e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Müşteri">
          <select
            className="input"
            value={customerId || ''}
            onChange={(e) => {
              const cid = e.target.value
              const first = data.vehicles.find((v) => v.customerId === cid)
              onChange({ customerId: cid, vehicleId: first?.id || '' })
            }}
            required
          >
            <option value="">Seçiniz…</option>
            {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Araç">
          <select className="input" value={vehicleId || ''} onChange={(e) => onChange({ customerId, vehicleId: e.target.value })} required disabled={!customerId}>
            <option value="">{customerId && !vehicles.length ? 'Kayıtlı araç yok' : 'Seçiniz…'}</option>
            {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate} · {v.brand} {v.model}</option>)}
          </select>
        </Field>
      </div>
    </div>
  )
}
