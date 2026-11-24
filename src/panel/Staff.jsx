import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, KeyRound, Pencil, ReceiptText, ShieldCheck, UserPlus, Users, Wallet } from 'lucide-react'
import { useStore } from '../store'
import { api } from '../api'
import { ROLES } from '../roles'
import { fmtDate, fmtTL, today } from '../utils'
import { ATT, ATT_CYCLE, leaveEntitlement, monthDays, payroll, seniorityYears, summarize } from '../hr'
import { Empty, Field, Modal, PageHeader } from '../components/ui'
import MobileCards from '../components/MobileCards'

const ROLE_CLS = {
  yonetici: 'bg-red-500/10 text-red-400 ring-red-500/30',
  danisman: 'bg-sky-500/10 text-sky-400 ring-sky-500/30',
  usta: 'bg-amber-500/10 text-amber-400 ring-amber-500/30',
  muhasebe: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/30',
}

export function RoleBadge({ role }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${ROLE_CLS[role] || ''}`}>{ROLES[role]?.label || role}</span>
}

const monthLabel = (m) => new Date(m + '-01T00:00:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })

// Puantaj kayıtları (seçilen aralık için)
function useAttendance(from, to) {
  const [items, setItems] = useState(null)
  const load = useCallback(() => api(`/staff/attendance?from=${from}&to=${to}`).then((r) => setItems(r.items)).catch(() => setItems([])), [from, to])
  useEffect(() => { setItems(null); load() }, [load])
  return [items, setItems, load]
}

// ---------- Personel listesi ----------
function StaffList({ staff, setStaff }) {
  const { call, user, data } = useStore()
  const [form, setForm] = useState(null)
  const [pwFor, setPwFor] = useState(null)
  const year = today().slice(0, 4)
  const [att] = useAttendance(`${year}-01-01`, `${year}-12-31`)
  const month = today().slice(0, 7)

  const save = async (e) => {
    e.preventDefault()
    const { id, name, email, role, password, phone, salary, hireDate } = form
    const hr = { phone, salary: salary === '' ? null : salary, hireDate: hireDate || null }
    const r = id
      ? await call(`/staff/${id}`, { method: 'PATCH', body: { name, email, role, ...hr } })
      : await call('/staff', { method: 'POST', body: { name, email, role, password, ...hr } })
    if (r) { setStaff(r.staff); setForm(null) }
  }
  const patch = async (s, body, msg) => {
    if (msg && !confirm(msg)) return
    const r = await call(`/staff/${s.id}`, { method: 'PATCH', body })
    if (r) setStaff(r.staff)
    return r
  }
  const resetPw = async (e) => {
    e.preventDefault()
    if (await patch(pwFor, { password: pwFor.password })) {
      setPwFor(null)
      alert('Şifre güncellendi. Yeni şifreyi personele kendiniz iletin.')
    }
  }

  const editStaff = (s) => setForm({ ...s, phone: s.phone || '', salary: s.salary ?? '', hireDate: s.hireDate || '' })
  const toggle = (s) => patch(s, { active: !s.active }, s.active ? `${s.name} pasifleştirilsin mi? Açık oturumları kapatılır ve kapanmamış işlerdeki ataması kaldırılır.` : `${s.name} yeniden aktif edilsin mi?`)

  const leaveInfo = (s) => {
    const years = seniorityYears(s.hireDate)
    const total = leaveEntitlement(data.config.ik.leaveRules, years)
    const used = (att || []).filter((a) => a.userId === s.id && a.status === 'izin').length
    return { years, total, used }
  }
  const thisMonth = (s) => summarize((att || []).filter((a) => a.userId === s.id && a.date.startsWith(month)))

  return (
    <>
      <div className="mb-4 flex justify-end">
        <button className="btn btn-primary" onClick={() => setForm({ name: '', email: '', role: 'usta', password: '', phone: '', salary: '', hireDate: today() })}><UserPlus size={16} /> Yeni Personel</button>
      </div>
      <div className="card overflow-x-auto">
        <MobileCards
          items={staff}
          onOpen={editStaff}
          render={(s) => {
            const self = s.id === user.id
            const li = leaveInfo(s)
            const m = thisMonth(s)
            return {
              tone: s.active ? '' : 'opacity-50',
              title: <>{s.name}{self && <span className="ml-1 text-xs font-normal text-zinc-500">(siz)</span>}</>,
              sub: [s.phone, s.email].filter(Boolean).join(' · '),
              right: <><RoleBadge role={s.role} />{s.salary != null && <div className="mt-1 text-xs text-zinc-400">{fmtTL(s.salary)}</div>}</>,
              meta: <>
                <span className={`font-semibold ${s.active ? 'text-emerald-400' : 'text-zinc-500'}`}>{s.active ? 'Aktif' : 'Pasif'}</span>
                {att && <span>Bu ay {m.geldi} geldi{m.gelmedi ? `, ${m.gelmedi} gelmedi` : ''}</span>}
                {s.hireDate && <span>İzin {li.used}/{li.total} gün</span>}
                {s.owner && <span className="text-red-400">Servis sahibi</span>}
                {s.twoFactor && <span className="text-emerald-400">2FA</span>}
              </>,
              actions: !s.owner && !self && <>
                <button className="btn btn-ghost btn-sm" onClick={() => setPwFor({ ...s, password: '' })}><KeyRound size={14} /> Şifre</button>
                <button className="btn btn-ghost btn-sm" onClick={() => toggle(s)}>{s.active ? 'Pasifleştir' : 'Aktifleştir'}</button>
              </>,
            }
          }}
        />
        <table className="hidden w-full sm:table">
          <thead className="border-b border-zinc-800"><tr><th className="th">Ad Soyad</th><th className="th">Rol</th><th className="th">Telefon</th><th className="th text-right">Maaş</th><th className="th">Bu ay</th><th className="th">Yıllık izin</th><th className="th">Durum</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-zinc-800">
            {staff.map((s) => {
              const self = s.id === user.id
              const li = leaveInfo(s)
              const m = thisMonth(s)
              return (
                <tr key={s.id} className={s.active ? '' : 'opacity-50'}>
                  <td className="td font-medium">
                    {s.name}{self && <span className="ml-1 text-xs text-zinc-500">(siz)</span>}
                    <div className="text-xs font-normal text-zinc-500">{s.email}</div>
                    <div className="flex gap-2 text-[11px]">
                      {s.owner && <span className="inline-flex items-center gap-0.5 text-red-400"><ShieldCheck size={11} /> Servis sahibi</span>}
                      {s.twoFactor && <span className="text-emerald-400">2FA açık</span>}
                    </div>
                  </td>
                  <td className="td"><RoleBadge role={s.role} /></td>
                  <td className="td text-zinc-400">{s.phone || '—'}</td>
                  <td className="td text-right">{s.salary != null ? fmtTL(s.salary) : '—'}</td>
                  <td className="td text-xs text-zinc-400">
                    {att ? <>{m.geldi} geldi{m.gelmedi ? <span className="text-red-400"> · {m.gelmedi} gelmedi</span> : ''}{m.izin ? ` · ${m.izin} izin` : ''}</> : '…'}
                  </td>
                  <td className="td text-xs text-zinc-400">
                    {s.hireDate ? <>{li.used}/{li.total} gün <span className="text-zinc-600">· {li.years} yıl</span></> : <span className="text-zinc-600">İşe giriş yok</span>}
                  </td>
                  <td className="td"><span className={`text-xs font-semibold ${s.active ? 'text-emerald-400' : 'text-zinc-500'}`}>{s.active ? 'Aktif' : 'Pasif'}</span></td>
                  <td className="td whitespace-nowrap text-right">
                    <button className="rounded p-1.5 text-zinc-500 hover:text-white" title="Düzenle" aria-label="Düzenle" onClick={() => editStaff(s)}><Pencil size={15} /></button>
                    {!s.owner && !self && (
                      <>
                        <button className="rounded p-1.5 text-zinc-500 hover:text-white" title="Şifre belirle" aria-label="Şifre belirle" onClick={() => setPwFor({ ...s, password: '' })}><KeyRound size={15} /></button>
                        <button className="btn btn-ghost btn-sm ml-1" onClick={() => toggle(s)}>{s.active ? 'Pasifleştir' : 'Aktifleştir'}</button>
                      </>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-zinc-500">Yıllık izin, <Link to="/panel/ayarlar/ik" className="text-red-400 hover:underline">İK ayarlarındaki</Link> kıdem kurallarına göre hesaplanır; kullanılan gün puantajdaki “Yıllık izin” kayıtlarından sayılır.</p>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Personeli düzenle' : 'Yeni personel'}>
        {form && (
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label="Ad Soyad" className="sm:col-span-2"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus /></Field>
            <Field label="E-posta (giriş için)"><input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
            <Field label="Telefon"><input type="tel" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="05xx xxx xx xx" /></Field>
            <Field label="Rol">
              <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} disabled={form.owner || form.id === user.id}>
                {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
              </select>
            </Field>
            <Field label="İşe giriş tarihi"><input type="date" className="input" value={form.hireDate} onChange={(e) => setForm({ ...form, hireDate: e.target.value })} /></Field>
            <Field label="Aylık maaş (₺, brüt)"><input type="number" min="0" step="0.01" className="input" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></Field>
            <div className="self-end text-xs text-zinc-500 sm:pb-2">{ROLES[form.role]?.desc}</div>
            {!form.id && (
              <Field label="İlk şifre" className="sm:col-span-2">
                <input type="text" className="input font-mono" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={8} required autoComplete="off" />
                <span className="mt-1 block text-xs text-zinc-500">En az 8 karakter. Personel giriş yaptıktan sonra kendi şifresini değiştirebilir.</span>
              </Field>
            )}
            {form.id && form.twoFactor && !form.owner && form.id !== user.id && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200 sm:col-span-2">
                Personel doğrulama uygulamasına erişemiyorsa iki adımlı doğrulamasını sıfırlayabilirsiniz.
                <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { if (await patch(form, { reset2fa: true }, 'İki adımlı doğrulama sıfırlansın mı? Personel bir sonraki girişte yalnızca şifresiyle girer.')) setForm(null) }}>2FA sıfırla</button>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
              <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Vazgeç</button>
              <button className="btn btn-primary">Kaydet</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!pwFor} onClose={() => setPwFor(null)} title={pwFor ? `${pwFor.name} · Yeni şifre` : ''}>
        {pwFor && (
          <form onSubmit={resetPw} className="space-y-3">
            <Field label="Yeni şifre"><input type="text" className="input font-mono" value={pwFor.password} onChange={(e) => setPwFor({ ...pwFor, password: e.target.value })} minLength={8} required autoComplete="off" autoFocus /></Field>
            <p className="text-xs text-zinc-500">Personelin açık oturumları kapatılır; yeni şifreyle tekrar giriş yapması gerekir.</p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setPwFor(null)}>Vazgeç</button>
              <button className="btn btn-primary">Şifreyi güncelle</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}

// ---------- Puantaj ----------
function Attendance({ staff }) {
  const { data } = useStore()
  const [month, setMonth] = useState(today().slice(0, 7))
  const days = monthDays(month)
  const [items, setItems] = useAttendance(days[0], days.at(-1))
  const [error, setError] = useState('')
  const active = staff.filter((s) => s.active)
  const holidays = Object.fromEntries(data.config.ik.holidays.map((h) => [h.date, h.name]))
  const map = useMemo(() => Object.fromEntries((items || []).map((a) => [`${a.userId}|${a.date}`, a.status])), [items])

  const cycle = async (userId, date) => {
    const cur = map[`${userId}|${date}`] || ''
    const next = ATT_CYCLE[(ATT_CYCLE.indexOf(cur) + 1) % ATT_CYCLE.length]
    // Önce ekranda güncelle, sunucu hata verirse geri al
    const prev = items
    setItems([...(items || []).filter((a) => !(a.userId === userId && a.date === date)), ...(next ? [{ userId, date, status: next }] : [])])
    try {
      setError('')
      await api('/staff/attendance', { method: 'PUT', body: { userId, date, status: next || null } })
    } catch (e) { setItems(prev); setError(e.message) }
  }

  const fillMonth = async (userId) => {
    if (!confirm('Boş olan iş günleri (Pazar ve resmi tatiller hariç) “Geldi” olarak işaretlensin mi?')) return
    const todo = days.filter((d) => d <= today() && new Date(d + 'T00:00:00').getDay() !== 0 && !holidays[d] && !map[`${userId}|${d}`])
    for (const d of todo) await api('/staff/attendance', { method: 'PUT', body: { userId, date: d, status: 'geldi' } }).catch(() => {})
    const r = await api(`/staff/attendance?from=${days[0]}&to=${days.at(-1)}`)
    setItems(r.items)
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input type="month" className="input !w-44" value={month} onChange={(e) => setMonth(e.target.value)} />
        <div className="flex flex-wrap gap-2 text-xs">
          {Object.entries(ATT).map(([k, a]) => <span key={k} className={`rounded px-2 py-1 ${a.cls}`}>{a.short} {a.label}</span>)}
          <span className="rounded bg-zinc-800 px-2 py-1 text-zinc-400">Tatil / Pazar</span>
        </div>
      </div>
      {error && <div className="mb-3 text-sm text-red-400">{error}</div>}
      <div className="card overflow-x-auto">
        {!items ? <div className="p-5 text-sm text-zinc-500">Yükleniyor…</div> : (
          <table className="text-xs">
            <thead>
              <tr className="border-b border-zinc-800">
                <th className="th sticky left-0 z-10 bg-zinc-900 !text-left">Personel</th>
                {days.map((d) => {
                  const dt = new Date(d + 'T00:00:00')
                  const off = dt.getDay() === 0 || holidays[d]
                  return <th key={d} title={holidays[d] || ''} className={`px-1 py-2 text-center font-medium ${off ? 'text-red-400/70' : 'text-zinc-500'}`}>{dt.getDate()}<div className="text-[9px]">{dt.toLocaleDateString('tr-TR', { weekday: 'narrow' })}</div></th>
                })}
                <th className="th">Özet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {active.map((s) => {
                const sum = summarize((items || []).filter((a) => a.userId === s.id))
                return (
                  <tr key={s.id}>
                    <td className="sticky left-0 z-10 whitespace-nowrap bg-zinc-900 px-3 py-1.5 text-sm">
                      {s.name}
                      <button className="ml-2 text-[10px] text-zinc-500 hover:text-red-400" onClick={() => fillMonth(s.id)} title="Boş iş günlerini “Geldi” yap">ayı doldur</button>
                    </td>
                    {days.map((d) => {
                      const st = map[`${s.id}|${d}`]
                      const off = new Date(d + 'T00:00:00').getDay() === 0 || holidays[d]
                      return (
                        <td key={d} className="p-0.5">
                          <button onClick={() => cycle(s.id, d)} title={`${fmtDate(d, { day: 'numeric', month: 'long' })}${holidays[d] ? ` · ${holidays[d]}` : ''}${st ? ` · ${ATT[st].label}` : ''}`}
                            className={`h-7 w-7 cursor-pointer rounded text-[11px] font-bold ${st ? ATT[st].cls : off ? 'bg-zinc-800/80 text-zinc-600' : 'bg-zinc-950 text-zinc-700 hover:bg-zinc-800'}`}>
                            {st ? ATT[st].short : ''}
                          </button>
                        </td>
                      )
                    })}
                    <td className="whitespace-nowrap px-3 text-zinc-400">{sum.geldi + sum.yarim * 0.5} gün{sum.gelmedi ? <span className="text-red-400"> · {sum.gelmedi} yok</span> : ''}{sum.izin ? ` · ${sum.izin} izin` : ''}{sum.rapor ? ` · ${sum.rapor} rapor` : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-3 text-xs text-zinc-500">Hücreye tıkladıkça durum değişir: boş → Geldi → Gelmedi → Yıllık izin → Rapor → Yarım gün → boş.</p>
    </>
  )
}

// ---------- Bordro ----------
function Payroll({ staff }) {
  const { data, can, add } = useStore()
  const [month, setMonth] = useState(today().slice(0, 7))
  const days = monthDays(month)
  const [items] = useAttendance(days[0], days.at(-1))
  const { absenceDeduction } = data.config.ik
  const rows = staff.filter((s) => s.active && s.salary != null).map((s) => {
    const summary = summarize((items || []).filter((a) => a.userId === s.id))
    return { s, summary, ...payroll({ salary: s.salary, summary, absenceDeduction }) }
  })
  const descOf = (s) => `Maaş ödemesi: ${s.name} (${monthLabel(month)})`
  const paid = (s) => data.cash.some((c) => c.type === 'gider' && c.desc === descOf(s))
  const total = rows.reduce((a, r) => a + r.net, 0)

  const pay = async (r) => {
    if (!confirm(`${r.s.name} için ${fmtTL(r.net)} maaş ödemesi kasaya gider olarak işlensin mi?`)) return
    await add('cash', { date: today(), type: 'gider', amount: Math.round(r.net * 100) / 100, desc: descOf(r.s), category: 'Maaş' })
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input type="month" className="input !w-44" value={month} onChange={(e) => setMonth(e.target.value)} />
        <span className="text-sm text-zinc-400">Devamsızlık kesintisi: <b className={absenceDeduction ? 'text-amber-300' : 'text-zinc-300'}>{absenceDeduction ? 'açık' : 'kapalı'}</b> <Link to="/panel/ayarlar/ik" className="text-xs text-red-400 hover:underline">değiştir</Link></span>
      </div>
      <div className="card overflow-x-auto">
        {!items ? <div className="p-5 text-sm text-zinc-500">Yükleniyor…</div> : rows.length === 0 ? (
          <div className="p-5"><Empty>Maaşı girilmiş aktif personel yok. Personel sekmesinden maaş ekleyin.</Empty></div>
        ) : (
          <>
          <MobileCards
            items={rows}
            getKey={(r) => r.s.id}
            render={(r) => ({
              title: r.s.name,
              sub: `${ROLES[r.s.role]?.label} · brüt ${fmtTL(r.gross)}`,
              right: <><div className="font-bold">{fmtTL(r.net)}</div>{r.deduction > 0 && <div className="text-[11px] text-amber-300">−{fmtTL(r.deduction)} kesinti</div>}</>,
              meta: <>
                <span>{r.summary.geldi + r.summary.yarim * 0.5} gün geldi</span>
                {r.summary.gelmedi > 0 && <span className="text-red-400">{r.summary.gelmedi} gelmedi</span>}
                {(r.summary.izin > 0 || r.summary.rapor > 0) && <span>{r.summary.izin} izin / {r.summary.rapor} rapor</span>}
              </>,
              actions: paid(r.s) ? <span className="text-xs font-semibold text-emerald-400">Kasaya işlendi</span>
                : can('kasa.yaz') && <button className="btn btn-ghost btn-sm" onClick={() => pay(r)}><Wallet size={14} /> Kasaya işle</button>,
            })}
          />
          <div className="flex justify-between border-t border-zinc-700 px-4 py-3 font-bold sm:hidden"><span>Toplam</span><span className="text-red-400">{fmtTL(total)}</span></div>
          <table className="hidden w-full sm:table">
            <thead className="border-b border-zinc-800"><tr><th className="th">Personel</th><th className="th text-right">Brüt maaş</th><th className="th text-center">Geldi</th><th className="th text-center">Gelmedi</th><th className="th text-center">İzin / Rapor</th><th className="th text-right">Kesinti</th><th className="th text-right">Ödenecek</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-zinc-800">
              {rows.map((r) => (
                <tr key={r.s.id}>
                  <td className="td font-medium">{r.s.name}<div className="text-xs font-normal text-zinc-500">{ROLES[r.s.role]?.label}</div></td>
                  <td className="td text-right">{fmtTL(r.gross)}</td>
                  <td className="td text-center text-zinc-400">{r.summary.geldi + r.summary.yarim * 0.5}</td>
                  <td className={`td text-center ${r.summary.gelmedi ? 'text-red-400' : 'text-zinc-400'}`}>{r.summary.gelmedi}</td>
                  <td className="td text-center text-zinc-400">{r.summary.izin} / {r.summary.rapor}</td>
                  <td className="td text-right text-amber-300">{r.deduction ? `−${fmtTL(r.deduction)}` : '—'}</td>
                  <td className="td text-right font-bold">{fmtTL(r.net)}</td>
                  <td className="td text-right">
                    {paid(r.s) ? <span className="text-xs font-semibold text-emerald-400">Kasaya işlendi</span>
                      : can('kasa.yaz') && <button className="btn btn-ghost btn-sm" onClick={() => pay(r)}><Wallet size={14} /> Kasaya işle</button>}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t border-zinc-700"><td className="td font-bold" colSpan={6}>Toplam</td><td className="td text-right font-extrabold text-red-400">{fmtTL(total)}</td><td /></tr></tfoot>
          </table>
          </>
        )}
      </div>
      <p className="mt-3 text-xs text-zinc-500">Bu bir ön hesaptır: SGK primi, gelir/damga vergisi ve asgari ücret istisnası hesaplanmaz. Resmi bordro için muhasebecinizin hesabını esas alın.</p>
    </>
  )
}

const TABS = [['liste', 'Personel', Users], ['puantaj', 'Puantaj', CalendarCheck], ['bordro', 'Bordro', ReceiptText]]

export default function Staff() {
  const { call } = useStore()
  const [staff, setStaff] = useState(null)
  const [tab, setTab] = useState('liste')
  useEffect(() => { call('/staff').then((r) => r && setStaff(r.staff)) }, [call])

  return (
    <>
      <PageHeader title="Personel" desc="Çalışanlar, rolleri, puantaj ve bordro" />
      <div className="mb-5 flex flex-wrap gap-1 rounded-xl bg-zinc-900 p-1 sm:w-fit">
        {TABS.map(([k, l, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${tab === k ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}><Icon size={15} /> {l}</button>
        ))}
      </div>
      {!staff ? <div className="text-sm text-zinc-500">Yükleniyor…</div> : (
        <>
          {tab === 'liste' && <StaffList staff={staff} setStaff={setStaff} />}
          {tab === 'puantaj' && <Attendance staff={staff} />}
          {tab === 'bordro' && <Payroll staff={staff} />}
        </>
      )}
    </>
  )
}
