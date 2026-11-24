// Tanıtım sayfası içeriği (sunucu ve arayüz ortak kullanır).
// Burada yazanlar ilk değerlerdir; asıl içerik platform yönetiminden (/yonetim › Site) düzenlenir ve veritabanında tutulur.
// Metinlerde {deneme} yazılan yer deneme gün sayısıyla (Fiyatlandırma) değiştirilir.
// Görsel alanları (logo, hero.image) yüklenen görselin kimliğini tutar; boşsa varsayılan görünüm kullanılır.

// Yönetimde seçilebilen ikonlar (adlar lucide-react ikonlarıdır)
export const ICONS = [
  'CalendarDays', 'ClipboardList', 'SquareKanban', 'FileText', 'Users', 'Car', 'ScanLine', 'Clock', 'Package', 'TriangleAlert',
  'ChartColumn', 'Wallet', 'Check', 'ShieldCheck', 'MessageCircle', 'Smartphone', 'Phone', 'Mail', 'Wrench', 'Gauge', 'Zap', 'Truck', 'BookUser',
]

export const SITE_DEFAULTS = {
  brand: { name: 'OtoTakip', logo: '' },
  seo: {
    title: 'OtoTakip | Oto Servis ve Tamirhane Yönetim Yazılımı',
    description: 'Oto servis ve tamirhaneler için randevu, iş emri, stok, kasa ve müşteri takibini tek panelde toplayan bulut tabanlı yönetim yazılımı.',
  },
  // Şirket ve iletişim: tanıtım sayfası alt bilgisinde, yasal metinlerde ve servislere giden uyarılarda kullanılır
  company: {
    title: '', // ticari unvan (ör. "Örnek Yazılım Ltd. Şti.")
    address: '',
    city: 'Türkiye',
    taxOffice: '',
    taxNo: '',
    mersis: '',
    kep: '',
    phone: '',
    whatsapp: '',
    email: '',
    hours: 'Pzt–Cmt 09:00–18:00',
    website: '',
  },
  social: { instagram: '', facebook: '', youtube: '', linkedin: '', x: '' },
  hero: {
    badge: 'Usta dostu, bulut tabanlı servis yazılımı',
    title: 'Servisinizin tüm işi',
    highlight: 'tek ekranda.',
    text: 'Randevudan teslimata, parçadan tahsilata kadar her adımı OtoTakip ile kayıt altına alın. Defter, not kâğıdı ve dağınık mesajlara son.',
    primaryCta: 'Kayıt Ol', // kayıt ekranını açar
    secondaryCta: 'Özellikleri Gör',
    bullets: ['{deneme} gün ücretsiz', 'Kredi kartı istemez', 'Kurulum gerektirmez', 'Sınırsız kullanıcı'],
    image: '', // boşsa panel önizlemesi çizilir
  },
  stats: [
    { value: '10+', label: 'Bağlantılı modül' },
    { value: '0 ₺', label: 'Kurulum ücreti' },
    { value: '7/24', label: 'Buluttan erişim' },
    { value: '∞', label: 'Kullanıcı hesabı' },
  ],
  problems: {
    eyebrow: 'Tanıdık geldi mi?',
    title: 'Servis işi hafızayla yürümez.',
    desc: 'Küçük atölyeden çok liftli servise kadar herkesin yaşadığı üç sorun.',
    items: [
      { title: 'Randevular birbirine giriyor', text: 'Telefonla alınan, deftere yazılan randevular unutuluyor; aynı saate iki araç geliyor.', quote: '"Bu aracı kim, ne zaman getirecekti?"' },
      { title: 'Araç geçmişi kayboluyor', text: 'Hangi parçanın ne zaman takıldığı, ne kadar ücret alındığı bulunamıyor.', quote: '"Bu arabanın balatası en son ne zaman değişti?"' },
      { title: 'Para ve parça takibi dağınık', text: 'Stok, veresiye ve kasa ayrı ayrı tutulunca ay sonunda hesap tutmuyor.', quote: '"Bu ay gerçekte ne kazandık?"' },
    ],
    solution: 'OtoTakip, servisin bütün akışını tek bir panelde birbirine bağlar.',
  },
  features: {
    eyebrow: 'Özellikler',
    title: 'İhtiyacınız olan her modül, tek pakette.',
    desc: 'Modüller birbirine bağlı çalışır: randevu iş emrine, iş emri stoğa ve kasaya akar.',
    tabs: [
      { name: 'Operasyon', items: [
        { icon: 'CalendarDays', title: 'Randevu Takvimi', text: 'Günlük ve haftalık görünüm, çakışma uyarısı, randevudan tek tıkla iş emrine geçiş.' },
        { icon: 'ClipboardList', title: 'Dijital İş Emri', text: 'Şikâyet, km, parça ve işçilik kalemleri; KDV hesabı ve yazdırılabilir çıktı.' },
        { icon: 'SquareKanban', title: 'İş Akışı Panosu', text: 'Araçları Bekliyor, Devam Ediyor, Hazır ve Teslim sütunları arasında sürükleyin.' },
        { icon: 'FileText', title: 'Teklif', text: 'Müşteriye fiyat teklifi hazırlayın; onaylanınca iş emrine dönüştürün.' },
      ] },
      { name: 'Müşteri & Araç', items: [
        { icon: 'Users', title: 'Müşteri Kartı', text: 'İletişim bilgileri, araçları ve bütün servis geçmişi tek kartta.' },
        { icon: 'Car', title: 'Plaka Bazlı Geçmiş', text: 'Plakayı yazın, aracın geçmiş tüm işlemlerini anında görün.' },
        { icon: 'ScanLine', title: 'Hızlı Araç Kabul', text: 'Plakayla arama ve kayıtlı araçları otomatik doldurma.' },
        { icon: 'Clock', title: 'Bakım Hatırlatma', text: 'Periyodik bakım zamanı gelen araçları listeleyin.' },
      ] },
      { name: 'Stok & Parça', items: [
        { icon: 'Package', title: 'Stok Kartları', text: 'Alış/satış fiyatı, kod ve minimum stok seviyesi.' },
        { icon: 'TriangleAlert', title: 'Kritik Stok Uyarısı', text: 'Azalan ürünler panelde kırmızıyla işaretlenir.' },
        { icon: 'ClipboardList', title: 'İş Emrinden Düşüm', text: 'İş emrine eklenen parça stoktan otomatik düşer.' },
        { icon: 'ChartColumn', title: 'Stok Değeri', text: 'Depodaki toplam ürün değerini anlık görün.' },
      ] },
      { name: 'Finans', items: [
        { icon: 'Wallet', title: 'Kasa', text: 'Gelir ve giderleri kaydedin; günlük ve aylık bakiyeyi izleyin.' },
        { icon: 'Check', title: 'Tek Tıkla Tahsilat', text: 'Hazır iş emrini tahsil edin, kasaya otomatik işlensin.' },
        { icon: 'ChartColumn', title: 'Raporlar', text: 'Aylık ciro, gider ve kârlılık özetleri.' },
        { icon: 'ShieldCheck', title: 'Açık Hesaplar', text: 'Tahsil edilmemiş iş emirlerini tek listede görün.' },
      ] },
      { name: 'İletişim', items: [
        { icon: 'MessageCircle', title: 'WhatsApp Bildirimi', text: 'Araç hazır olduğunda müşteriye hazır mesaj şablonuyla haber verin.' },
        { icon: 'Smartphone', title: 'Müşteri Portalı', text: 'Müşteri aracının durumunu bağlantıdan takip etsin.' },
        { icon: 'Phone', title: 'Hızlı Arama', text: 'Müşteri kartından tek dokunuşla arayın.' },
        { icon: 'Mail', title: 'Belge Paylaşımı', text: 'İş emrini PDF olarak yazdırın veya paylaşın.' },
      ] },
    ],
  },
  steps: {
    eyebrow: 'Nasıl Çalışır?',
    title: 'Kapıdan girişten teslimata 4 adım.',
    items: [
      { icon: 'Car', title: 'Araç Kabul', text: 'Plaka ve km girilir, müşteri şikâyeti kaydedilir.' },
      { icon: 'ClipboardList', title: 'İş Emri', text: 'Parça ve işçilik kalemleri eklenir, tutar otomatik hesaplanır.' },
      { icon: 'Wrench', title: 'Atölye', text: 'Usta işi panoda ilerletir; herkes aracın durumunu görür.' },
      { icon: 'Wallet', title: 'Teslim & Tahsilat', text: 'Müşteriye haber verilir, ödeme kasaya işlenir.' },
    ],
  },
  pricing: {
    eyebrow: 'Fiyat',
    title: 'Tek paket. Tüm modüller dahil.',
    desc: 'Ek modül, kullanıcı başı ücret ya da sürpriz fatura yok. Fiyatlara KDV dahil değildir.',
    featuredBadge: 'En çok tercih edilen',
    cta: 'Ücretsiz Başla',
    includes: ['Randevu & İş Emri', 'Müşteri & Araç', 'Stok & Parça', 'Kasa & Raporlar', 'İş Akışı Panosu', 'WhatsApp Bildirimi', 'Müşteri Portalı', 'Sınırsız Kullanıcı'],
  },
  faq: {
    eyebrow: 'SSS',
    title: 'Sık sorulan sorular',
    items: [
      { q: 'OtoTakip nedir?', a: 'Oto servis ve tamirhaneler için randevu, iş emri, stok, kasa ve müşteri takibini tek panelde toplayan bulut tabanlı bir yönetim yazılımıdır.' },
      { q: 'Bilgisayara kurulum gerekiyor mu?', a: 'Hayır. Tarayıcısı olan her bilgisayar, tablet veya telefondan giriş yapıp kullanabilirsiniz.' },
      { q: 'Deneme süresinden sonra ücret çekilir mi?', a: 'Hayır. Deneme için kart bilgisi istenmez; devam etmek isterseniz paket seçersiniz.' },
      { q: 'Kaç kullanıcı ekleyebilirim?', a: 'Kullanıcı sınırı yoktur. Usta, danışman ve kasa sorumlusu aynı paneli kullanabilir.' },
      { q: 'Stok iş emrinden otomatik düşer mi?', a: 'Evet. İş emrine stoktan bir parça eklediğinizde miktar otomatik düşer; kalemi silerseniz stoğa geri eklenir.' },
      { q: 'Verilerim güvende mi?', a: 'Veriler şifreli bağlantıyla taşınır ve düzenli olarak yedeklenir. Verilerinizi istediğiniz zaman dışa aktarabilirsiniz.' },
    ],
  },
  cta: {
    title: '{deneme} gün deneyin, farkı servisinizde görün.',
    text: 'Taahhüt yok, kredi kartı yok. Verilerinizi dakikalar içinde girmeye başlayın.',
    button: 'Hemen Başla',
  },
  footer: {
    about: 'Oto servis ve tamirhaneler için bulut tabanlı yönetim yazılımı. Randevudan kasaya her şey tek panelde.',
    copyright: 'Tüm hakları saklıdır.',
  },
}

// Metindeki {deneme} yer tutucusunu doldurur
export const fillTrial = (text, trialDays) => String(text ?? '').replace(/\{deneme\}/g, String(trialDays ?? ''))

// Kayıtlı içeriği varsayılanların üstüne yerleştirir (yeni alan eklenirse eksik kalmasın).
// Diziler bütün olarak değiştirilir; nesneler alan alan birleştirilir.
export function mergeSite(saved, defaults = SITE_DEFAULTS) {
  if (Array.isArray(defaults)) return Array.isArray(saved) ? saved : defaults
  if (defaults && typeof defaults === 'object') {
    const out = {}
    for (const k of Object.keys(defaults)) out[k] = mergeSite(saved?.[k], defaults[k])
    return out
  }
  return typeof saved === typeof defaults ? saved : defaults
}

// Yönetimden gelen içeriği varsayılanların biçimine göre temizler: bilinmeyen alanlar atılır,
// metinler kırpılır ve uzunlukları sınırlanır, listeler en fazla 30 öğe olur.
const LONG = new Set(['text', 'desc', 'a', 'about', 'description', 'solution', 'address'])
export function cleanSite(input, defaults = SITE_DEFAULTS, key = '') {
  if (Array.isArray(defaults)) {
    if (!Array.isArray(input)) return defaults
    const tpl = defaults[0]
    return input.slice(0, 30).map((it) => cleanSite(it, tpl, key))
  }
  if (defaults && typeof defaults === 'object') {
    const out = {}
    for (const k of Object.keys(defaults)) out[k] = cleanSite(input?.[k], defaults[k], k)
    return out
  }
  const max = LONG.has(key) ? 1000 : 200
  let v = String(input ?? '').trim().slice(0, max)
  if (key === 'icon' && !ICONS.includes(v)) v = 'Check'
  if ((key === 'logo' || key === 'image') && v && !/^[A-Za-z0-9_-]{6,40}$/.test(v)) v = ''
  return v
}
