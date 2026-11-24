import { useState } from 'react'
import { useStore } from '../store'
import { CASH_CATEGORIES } from '../config'
import { today } from '../utils'
import { Field, Modal } from './ui'
import { MethodPicker } from './Finance'

// Sistemin kendi yazdığı kategoriler elle seçilmez (iş emri tahsilatı, cari tahsilat, tedarikçi ödemesi kendi ekranlarından girilir)
const SYSTEM = new Set(['Servis tahsilatı', 'Cari tahsilat', 'Tedarikçi ödemesi', 'Parça alımı'])

// Elle gelir/gider kaydı (ör. kira, fatura). type: 'gelir' | 'gider'
export default function CashEntryModal({ type, onClose }) {
  const { add } = useStore()
  const cats = CASH_CATEGORIES[type].filter((c) => !SYSTEM.has(c))
  const [f, setF] = useState({ type, date: today(), amount: '', desc: '', category: cats[0], method: 'nakit' })
  const save = async (e) => {
    e.preventDefault()
    if (await add('cash', f)) onClose()
  }
  return (
    <Modal open onClose={onClose} title={type === 'gelir' ? 'Gelir ekle' : 'Gider ekle'}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tutar (₺)"><input type="number" min="0.01" step="0.01" className="input text-lg font-bold" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required autoFocus /></Field>
          <Field label="Tarih"><input type="date" className="input" value={f.date} max={today()} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field>
        </div>
        <Field label="Kategori">
          <select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {cats.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Açıklama"><input className="input" value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} placeholder={type === 'gelir' ? 'ör. Hurda satışı' : 'ör. Kasım kirası'} required maxLength={200} /></Field>
        <div><span className="label">Ödeme türü</span><MethodPicker value={f.method} onChange={(method) => setF({ ...f, method })} /></div>
        {type === 'gider' && <p className="text-xs text-zinc-500">Tedarikçi ödemelerini Tedarikçiler ya da Parça Siparişleri ekranından, maaşları Personel ekranından girin; böylece borçlar doğru düşer.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}
