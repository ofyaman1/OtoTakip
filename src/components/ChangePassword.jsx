import { useState } from 'react'
import { api } from '../api'
import { Field, Modal } from './ui'

export default function ChangePassword({ open, onClose }) {
  const [f, setF] = useState({ current: '', next: '', again: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const close = () => {
    setF({ current: '', next: '', again: '' })
    setError('')
    onClose()
  }

  const submit = async (e) => {
    e.preventDefault()
    if (f.next !== f.again) return setError('Yeni şifreler eşleşmiyor.')
    setBusy(true)
    setError('')
    try {
      await api('/auth/password', { method: 'POST', body: { current: f.current, next: f.next } })
      alert('Şifreniz değiştirildi. Diğer cihazlardaki oturumlarınız kapatıldı.')
      close()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={close} title="Şifremi Değiştir">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Mevcut şifre"><input type="password" className="input" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} autoComplete="current-password" required autoFocus /></Field>
        <Field label="Yeni şifre"><input type="password" className="input" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} autoComplete="new-password" minLength={8} required /></Field>
        <Field label="Yeni şifre (tekrar)"><input type="password" className="input" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} autoComplete="new-password" minLength={8} required /></Field>
        {error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn btn-ghost" onClick={close}>Vazgeç</button>
          <button className="btn btn-primary" disabled={busy}>Değiştir</button>
        </div>
      </form>
    </Modal>
  )
}
