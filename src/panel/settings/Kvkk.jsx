import { Link } from 'react-router-dom'
import { Check, Info, TriangleAlert } from 'lucide-react'
import { SectionTitle } from './common'

// Yalnızca sistemin gerçekten yaptığı şeyler yazılır; yapılmayanlar açıkça belirtilir.
const DONE = [
  ['Şifreler', 'Kullanıcı şifreleri düz metin olarak saklanmaz; tuzlanmış scrypt özeti tutulur. Kurtarma kodları da özet olarak saklanır.'],
  ['Oturumlar', 'Oturum anahtarı JavaScript ile okunamayan (httpOnly) bir çerezde tutulur; sunucuda yalnızca özeti saklanır. Şifre değişince diğer oturumlar kapatılır.'],
  ['Erişim yetkisi', 'Her servis yalnızca kendi verisini görür. Kasa, personel maaşları ve işlem geçmişi yalnızca yetkili rollere açıktır.'],
  ['Müşteri portalı', 'Portal bağlantısı tahmin edilemeyen 192 bitlik bir anahtardır; yalnızca o müşterinin bilgilerini gösterir, arama motorlarına kapalıdır ve istendiğinde iptal edilir.'],
  ['İşlem kaydı', 'Kişisel veriye dokunan her değişiklik, dışa aktarma ve giriş denemesi kim/ne zaman bilgisiyle işlem geçmişine yazılır.'],
  ['Bilgi talebi (md. 11)', 'Müşteriler sayfasında bir müşteriyi açıp “Verilerini indir” ile ona ait tüm kayıtları tek dosya olarak verebilirsiniz.'],
  ['Silme talebi', 'Yönetici “Anonimleştir” ile müşterinin ad, telefon, e-posta, adres, vergi no, plaka ve şasi/motor numaralarını kalıcı olarak siler; işlem geçmişindeki ad/telefon/plaka da maskelenir. İş emri tutarları yasal saklama için korunur.'],
  ['Yedekleme', 'Sunucu çalıştığı sürece veritabanının yedeği günde bir kez otomatik alınır ve bütünlüğü denetlenir.'],
]
const NOT_DONE = [
  ['Diskte şifreleme', 'Veritabanı dosyası (data/ototakip.db) sunucu diskinde şifrelenmeden durur. Sunucunuzda disk şifrelemesini açmanız ve dosyaya erişimi kısıtlamanız gerekir.'],
  ['Otomatik silme', 'Saklama süresi dolan kayıtlar otomatik silinmez; silme talepleri elle yapılır.'],
  ['Yedek şifreleme', 'Yedek dosyaları şifrelenmeden saklanır. Silinen veya anonimleştirilen veriler, eski yedekler silinene kadar o yedeklerde kalır.'],
  ['WhatsApp', 'Mesajlar wa.me bağlantısıyla sizin WhatsApp hesabınızdan gönderilir; WhatsApp’a giden veriler Meta’nın koşullarına tabidir.'],
]

export default function Kvkk() {
  return (
    <>
      <SectionTitle title="KVKK bilgisi" desc="6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında OtoTakip'in müşteri ve personel verilerini nasıl koruduğu." />
      <div className="mb-5 flex gap-3 rounded-xl border border-sky-500/30 bg-sky-500/5 p-4 text-sm text-sky-100/80">
        <Info size={18} className="mt-0.5 shrink-0 text-sky-400" />
        <div>Müşterilerinizin verileri için <b>veri sorumlusu servisinizdir</b>. Müşterilerinize aydınlatma metni sunmak ve gerekiyorsa açık rıza almak sizin sorumluluğunuzdadır. Bu sayfa hukuki danışmanlık değildir.</div>
      </div>

      <div className="mb-2 font-semibold">Sistemin yaptıkları</div>
      <div className="card divide-y divide-zinc-800">
        {DONE.map(([t, d]) => (
          <div key={t} className="flex gap-3 px-5 py-3.5">
            <Check size={18} className="mt-0.5 shrink-0 text-emerald-400" />
            <div><div className="text-sm font-semibold">{t}</div><div className="text-sm text-zinc-400">{d}</div></div>
          </div>
        ))}
      </div>

      <div className="mb-2 mt-6 font-semibold">Sizin yapmanız gerekenler</div>
      <div className="card divide-y divide-zinc-800">
        {NOT_DONE.map(([t, d]) => (
          <div key={t} className="flex gap-3 px-5 py-3.5">
            <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber-400" />
            <div><div className="text-sm font-semibold">{t}</div><div className="text-sm text-zinc-400">{d}</div></div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-zinc-500">
        Müşteri verisi talepleri için <Link to="/panel/musteriler" className="text-red-400 hover:underline">Müşteriler</Link> sayfasından ilgili müşteriyi açın.
      </p>
    </>
  )
}
