import { useState } from 'react'
import { Check, Copy, ExternalLink, KeyRound, Link2, MessageCircle, RefreshCw, Smartphone, Unlink } from 'lucide-react'
import { useStore } from '../store'
import { api } from '../api'
import { Modal } from './ui'
import { waNumber } from '../utils'
import { portalUrl } from '../messages'

export { portalUrl } from '../messages'

export { waNumber } from '../utils'

const loginUrl = () => `${window.location.origin}/portal/giris`

function CopyBtn({ text }) {
  const [ok, setOk] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setOk(true)
      setTimeout(() => setOk(false), 2000)
    } catch {
      prompt('Kopyalayın:', text)
    }
  }
  return <button type="button" className="btn btn-ghost shrink-0" onClick={copy} title="Kopyala" aria-label="Kopyala">{ok ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}</button>
}

// Telefon + şifreyle giriş: servis şifre oluşturur ve müşteriye iletir
function PhoneLogin({ customer }) {
  const { data, call } = useStore()
  const [created, setCreated] = useState(null) // { password, shopCode }
  const [busy, setBusy] = useState(false)
  const code = created?.shopCode || data.shop.portalCode
  const enabled = !!customer.portalLogin || !!created

  const create = async () => {
    if (enabled && !confirm('Yeni şifre oluşturulacak; müşterinin eski şifresi çalışmaz ve açık oturumları kapanır. Devam edilsin mi?')) return
    setBusy(true)
    try {
      const r = await api(`/customers/${customer.id}/portal-password`, { method: 'POST' })
      setCreated({ password: r.password, shopCode: r.shopCode })
      await call('/data') // müşteri kartındaki durum güncellensin
    } catch (e) {
      alert(e.message)
    } finally {
      setBusy(false)
    }
  }
  const disable = async () => {
    if (!confirm('Müşteri artık telefon ve şifreyle giriş yapamayacak (bağlantı varsa o çalışmaya devam eder). Devam edilsin mi?')) return
    await call(`/customers/${customer.id}/portal-password`, { method: 'DELETE' })
    setCreated(null)
  }

  const waText = created && encodeURIComponent(
    `Merhaba ${customer.name}, ${data.shop.name} müşteri portalına telefonunuzla giriş yapabilirsiniz.\n` +
    `Adres: ${loginUrl()}\nTelefon: ${customer.phone}\nŞifre: ${created.password}\n` +
    `(Birden fazla serviste kaydınız varsa servis kodu: ${created.shopCode})\nGiriş yaptıktan sonra şifrenizi değiştirebilirsiniz.`,
  )

  return (
    <section className="space-y-3 rounded-xl border border-zinc-800 p-4">
      <div className="flex items-center gap-2 font-semibold"><KeyRound size={16} className="text-red-400" /> Telefon ve şifreyle giriş</div>
      <p className="text-xs text-zinc-500">
        Müşteri <b className="text-zinc-300">{loginUrl().replace(/^https?:\/\//, '')}</b> adresinden telefon numarası ({customer.phone || 'telefon girilmemiş'}) ve şifresiyle girer.
        Aynı numara başka serviste de kayıtlıysa servis kodunu yazar: <b className="font-mono text-zinc-300">{code}</b>
      </p>

      {created ? (
        <div className="space-y-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
          <div className="text-xs text-emerald-300">Şifre oluşturuldu. Bir daha gösterilmeyecek; şimdi müşteriye iletin.</div>
          <div className="flex gap-2">
            <input className="input font-mono text-lg tracking-wider" value={created.password} readOnly onFocus={(e) => e.target.select()} aria-label="Oluşturulan şifre" />
            <CopyBtn text={created.password} />
          </div>
          <a className="btn btn-primary w-full" href={`https://wa.me/${waNumber(customer.phone)}?text=${waText}`} target="_blank" rel="noreferrer">
            <MessageCircle size={16} /> Giriş bilgilerini WhatsApp ile gönder
          </a>
        </div>
      ) : (
        <div className="text-sm">
          {enabled
            ? <span className="text-emerald-400">Açık · şifre {new Date(customer.portalLogin.replace(' ', 'T') + 'Z').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })} tarihinde belirlendi</span>
            : <span className="text-zinc-400">Kapalı · müşterinin henüz şifresi yok.</span>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button className="btn btn-ghost btn-sm border border-zinc-700" disabled={busy} onClick={create}>
          <KeyRound size={14} /> {enabled ? 'Yeni şifre oluştur' : 'Şifre oluştur ve girişi aç'}
        </button>
        {enabled && <button className="btn btn-sm text-zinc-500 hover:text-red-400" onClick={disable}><Unlink size={14} /> Girişi kapat</button>}
      </div>
      <p className="text-[11px] text-zinc-600">Müşteri, bağlantıyla açtığı portalda da kendi şifresini belirleyebilir.</p>
    </section>
  )
}

export default function PortalShare({ customer, onClose }) {
  const { call, data } = useStore()
  const token = customer.portalToken
  const url = token ? portalUrl(token) : ''

  const create = () => call(`/customers/${customer.id}/portal`, { method: 'POST' })
  const rotate = () =>
    confirm('Yeni bağlantı oluşturulacak ve müşterideki eski bağlantı çalışmaz hale gelecek. Devam edilsin mi?') && create()
  const revoke = () =>
    confirm('Bağlantı iptal edilecek; müşteri bu bağlantıyla portala erişemeyecek. Devam edilsin mi?') && call(`/customers/${customer.id}/portal`, { method: 'DELETE' })

  const waText = encodeURIComponent(
    `Merhaba ${customer.name}, ${data.shop.name} müşteri portalınız hazır. Aracınızın servis durumunu, iş emirlerinizi ve randevularınızı buradan takip edebilirsiniz:\n${url}`,
  )

  // Güncel müşteri kaydı (şifre durumu değişince yeniden çizilsin)
  const current = data.customers.find((c) => c.id === customer.id) || customer

  return (
    <Modal open onClose={onClose} title={`Müşteri Portalı · ${customer.name}`}>
      <div className="space-y-4">
        <p className="text-xs text-zinc-500">
          Müşteri portalda araçlarının servis durumunu, yapılan işlemleri ve parçaları, tutarları, servis geçmişini ve yaklaşan randevularını görür; teklif ve iş emrini onaylayabilir.
          İki giriş yolu var: kişisel bağlantı ya da telefon ve şifre.
        </p>

        <section className="space-y-3 rounded-xl border border-zinc-800 p-4">
          <div className="flex items-center gap-2 font-semibold"><Link2 size={16} className="text-red-400" /> Kişisel bağlantı</div>
          {!token ? (
            <div>
              <p className="text-xs text-zinc-500">Müşteri bu bağlantıyla şifre girmeden portalı açar.</p>
              <button className="btn btn-primary btn-sm mt-3" onClick={create}><Smartphone size={14} /> Bağlantı Oluştur</button>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <input className="input font-mono text-xs" value={url} readOnly onFocus={(e) => e.target.select()} aria-label="Portal bağlantısı" />
                <CopyBtn text={url} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <a className="btn btn-primary" href={`https://wa.me/${waNumber(customer.phone)}?text=${waText}`} target="_blank" rel="noreferrer">
                  <MessageCircle size={16} /> WhatsApp ile Gönder
                </a>
                <a className="btn btn-ghost" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Portalı Önizle</a>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200/80">
                Bu bağlantıya sahip olan herkes müşterinin servis bilgilerini görebilir. Yalnızca müşterinin kendisiyle paylaşın; yanlış kişiye gittiyse yenileyin.
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <button className="btn btn-ghost btn-sm" onClick={rotate}><RefreshCw size={14} /> Bağlantıyı Yenile</button>
                <button className="btn btn-sm text-zinc-500 hover:text-red-400" onClick={revoke}><Unlink size={14} /> İptal Et</button>
              </div>
            </>
          )}
        </section>

        <PhoneLogin customer={current} />
      </div>
    </Modal>
  )
}
