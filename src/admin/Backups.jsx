// Yedekler: otomatik yedeklerin durumu, elle yedek alma ve indirme
import { useCallback, useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, DatabaseBackup, Download } from 'lucide-react'
import { api } from '../api'
import { Empty, Field, Modal } from '../components/ui'

const fmtSize = (n) => (n < 1048576 ? `${Math.ceil(n / 1024)} KB` : `${(n / 1048576).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB`)
const fmtAt = (s) => new Date(s).toLocaleString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function DownloadModal({ file, onClose }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/backups/${file.name}/download`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminPassword: pw }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Yedek indirilemedi.')
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10e3)
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="Yedeği indir">
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-zinc-400">Dosya bütün servislerin müşteri bilgilerini şifrelenmemiş olarak içerir. Güvenli bir yerde saklayın.</p>
        <Field label="Yönetici şifreniz"><input type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required autoFocus /></Field>
        {error && <div className="text-sm text-red-400" role="status">{error}</div>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Hazırlanıyor…' : 'İndir'}</button>
      </form>
    </Modal>
  )
}

export default function Backups() {
  const [st, setSt] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [file, setFile] = useState(null)
  const load = useCallback(() => api('/admin/backups').then(setSt).catch((e) => setMsg({ ok: false, text: e.message })), [])
  useEffect(() => { load() }, [load])

  const take = async () => {
    setBusy(true)
    setMsg(null)
    try {
      setSt(await api('/admin/backups', { method: 'POST' }))
      setMsg({ ok: true, text: 'Yedek alındı ve denetlendi.' })
    } catch (e) {
      setMsg({ ok: false, text: e.message })
      load()
    } finally {
      setBusy(false)
    }
  }

  const notice = msg && <div className={`text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`} role="status">{msg.text}</div>
  if (!st) return notice || <div className="text-sm text-zinc-500">Yükleniyor…</div>
  const bad = st.stale || st.lastError
  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        {bad ? <CircleAlert className="shrink-0 text-red-400" /> : <CircleCheck className="shrink-0 text-emerald-400" />}
        <div className="flex-1">
          <div className="font-bold">{st.lastError ? 'Son yedek alınamadı' : st.stale ? 'Güncel yedek yok' : 'Yedekler güncel'}</div>
          <div className="text-sm text-zinc-400">
            {st.last ? `Son yedek: ${fmtAt(st.last)}.` : 'Henüz yedek alınmadı.'} Sunucu açıkken günde bir kez kendiliğinden alınır.
          </div>
          {st.lastError && <div className="mt-1 text-sm text-red-400">{fmtAt(st.lastError.at)}: {st.lastError.message}</div>}
        </div>
        <button className="btn btn-primary" onClick={take} disabled={busy}><DatabaseBackup size={16} /> {busy ? 'Alınıyor…' : 'Şimdi yedek al'}</button>
      </div>
      {notice}
      {st.copyError ? (
        <div className="card p-4 text-sm text-red-400">İkinci kopya yazılamadı ({st.copyDir}): {st.copyError.message}</div>
      ) : (
        <p className={`text-sm ${st.copyDir ? 'text-zinc-500' : 'text-amber-300'}`}>
          {st.copyDir ? `İkinci kopya: ${st.copyDir}` : 'İkinci kopya kapalı: yedekler veritabanıyla aynı bilgisayarda duruyor. Disk bozulursa ikisi de gider. Yedeği düzenli indirin ya da .env dosyasında BACKUP_COPY_DIR tanımlayın.'}
        </p>
      )}
      {!st.files.length ? <Empty>Henüz yedek yok.</Empty> : (
        <div className="card divide-y divide-zinc-800 text-sm">
          {st.files.map((f) => (
            <div key={f.name} className="flex items-center gap-4 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{fmtAt(f.at)}</div>
                <div className="truncate text-xs text-zinc-500">{f.kind === 'oto' ? 'Otomatik' : 'Elle'} · {fmtSize(f.size)} · {f.name}</div>
              </div>
              <button className="btn btn-ghost btn-sm border border-zinc-700" onClick={() => setFile(f)} aria-label={`${fmtAt(f.at)} yedeğini indir`}><Download size={14} /> <span className="hidden sm:inline">İndir</span></button>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-zinc-500">Saklama: son {st.keep.daily} günlük, {st.keep.weekly} haftalık ve {st.keep.manual} elle alınan yedek. Geri yükleme sunucuda yapılır: npm run yedek:geri</p>
      {file && <DownloadModal file={file} onClose={() => setFile(null)} />}
    </div>
  )
}
