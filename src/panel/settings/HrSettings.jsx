import { useState } from 'react'
import { CalendarPlus, Plus, Trash2 } from 'lucide-react'
import { turkishHolidays } from '../../holidays'
import { fmtDate, today } from '../../utils'
import { Field } from '../../components/ui'
import { Row, SaveBar, SectionTitle, Toggle, useConfigDraft } from './common'

export default function HrSettings() {
  const { draft, update, save, dirty, busy, saved, reset } = useConfigDraft('ik')
  const [year, setYear] = useState(Number(today().slice(0, 4)))
  const [h, setH] = useState({ date: '', name: '' })
  const [note, setNote] = useState('')

  const setRule = (i, k, v) => update({ ...draft, leaveRules: draft.leaveRules.map((r, j) => (j === i ? { ...r, [k]: v } : r)) })
  const num = (v) => (v === '' ? null : Number(v))
  const holidays = draft.holidays.filter((x) => x.date.startsWith(String(year)))

  const addTurkish = () => {
    const { list, hasReligious } = turkishHolidays(year)
    const map = new Map(draft.holidays.map((x) => [x.date, x]))
    let added = 0
    for (const x of list) if (!map.has(x.date)) { map.set(x.date, x); added++ }
    update({ ...draft, holidays: [...map.values()].sort((a, b) => a.date.localeCompare(b.date)) })
    setNote(`${added} tatil eklendi.${hasReligious ? '' : ` ${year} için Ramazan ve Kurban Bayramı tarihleri ekli değil; Diyanet takvimine göre elle ekleyin.`}`)
  }
  const addOne = (e) => {
    e.preventDefault()
    if (!h.date) return
    update({ ...draft, holidays: [...draft.holidays.filter((x) => x.date !== h.date), { date: h.date, name: h.name || 'Tatil' }].sort((a, b) => a.date.localeCompare(b.date)) })
    setH({ date: '', name: '' })
  }

  return (
    <>
      <SectionTitle title="İK ayarları" desc="Yıllık izin hakları, devamsızlık kesintisi ve resmi tatiller. Puantaj ve bordro bu ayarlara göre hesaplanır." />

      <div className="mb-2 flex items-center justify-between">
        <div className="font-semibold">Yıllık izin hakkı (kıdeme göre)</div>
        <button className="btn btn-ghost btn-sm" disabled={draft.leaveRules.length >= 10} onClick={() => update({ ...draft, leaveRules: [...draft.leaveRules, { minYears: 0, maxYears: null, days: 14 }] })}><Plus size={14} /> Kural ekle</button>
      </div>
      <div className="card space-y-3 p-5">
        {draft.leaveRules.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-3">
            <Field label="En az yıl"><input type="number" min="0" className="input" value={r.minYears ?? ''} onChange={(e) => setRule(i, 'minYears', num(e.target.value))} /></Field>
            <Field label="En fazla yıl"><input type="number" min="0" className="input" placeholder="Sınırsız" value={r.maxYears ?? ''} onChange={(e) => setRule(i, 'maxYears', num(e.target.value))} /></Field>
            <Field label="İzin (gün)"><input type="number" min="0" className="input" value={r.days ?? ''} onChange={(e) => setRule(i, 'days', num(e.target.value))} /></Field>
            <button className="mb-1 rounded p-2 text-zinc-500 hover:text-red-400" onClick={() => update({ ...draft, leaveRules: draft.leaveRules.filter((_, j) => j !== i) })} aria-label="Sil"><Trash2 size={16} /></button>
          </div>
        ))}
        <p className="text-xs text-zinc-500">Varsayılanlar 4857 sayılı İş Kanunu'ndaki asgari sürelerdir (1–5 yıl: 14, 5–15 yıl: 20, 15 yıl ve üstü: 26 gün). İzin hakkı 1 yıl çalıştıktan sonra başlar.</p>
      </div>

      <div className="card mt-4">
        <Row label="Devamsızlıkta günlük kesinti" hint="Açıksa bordroda her “Gelmedi” günü için maaş/30, “Yarım gün” için yarısı düşülür">
          <Toggle checked={draft.absenceDeduction} onChange={(v) => update({ ...draft, absenceDeduction: v })} label="Devamsızlık kesintisi" />
        </Row>
      </div>

      <div className="mt-6 font-semibold">Resmi tatiller</div>
      <div className="card mt-2 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Yıl"><input type="number" min="2000" max="2100" className="input !w-28" value={year} onChange={(e) => { setYear(Number(e.target.value)); setNote('') }} /></Field>
          <button className="btn btn-ghost" onClick={addTurkish}><CalendarPlus size={16} /> Türkiye tatillerini ekle</button>
        </div>
        {note && <p className="mt-2 text-xs text-amber-300">{note}</p>}
        <form onSubmit={addOne} className="mt-4 grid grid-cols-[auto_1fr_auto] items-end gap-3">
          <Field label="Tarih"><input type="date" className="input" value={h.date} onChange={(e) => setH({ ...h, date: e.target.value })} required /></Field>
          <Field label="Tatil adı"><input className="input" value={h.name} maxLength={60} onChange={(e) => setH({ ...h, name: e.target.value })} /></Field>
          <button className="btn btn-ghost">Tatil ekle</button>
        </form>
        <div className="mt-4 divide-y divide-zinc-800 rounded-xl border border-zinc-800">
          {holidays.length === 0 && <div className="px-4 py-3 text-center text-sm text-zinc-500">{year} için tatil kaydı yok.</div>}
          {holidays.map((x) => (
            <div key={x.date} className="flex items-center gap-3 px-4 py-2 text-sm">
              <span className="w-44 text-zinc-400">{fmtDate(x.date, { day: 'numeric', month: 'long', weekday: 'long' })}</span>
              <span className="flex-1">{x.name}</span>
              <button className="rounded p-1 text-zinc-500 hover:text-red-400" onClick={() => update({ ...draft, holidays: draft.holidays.filter((y) => y.date !== x.date) })} aria-label="Sil"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      </div>
      <SaveBar dirty={dirty} busy={busy} saved={saved} onSave={save} onReset={reset} />
    </>
  )
}
