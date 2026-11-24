// Yasal metinlerin ilk taslakları. Asıl metinler platform yönetiminden (/yonetim › Yasal metinler) düzenlenir.
// ÖNEMLİ: Bu taslaklar genel şablondur; yayına almadan önce bir hukukçuya kontrol ettirilmelidir.
//
// Biçim: "## " başlık, "### " alt başlık, "- " madde, **kalın**, boş satır = yeni paragraf.
// Yer tutucular şirket bilgileriyle (Site › Şirket ve iletişim) doldurulur:
//   {marka} {unvan} {adres} {eposta} {telefon} {mersis} {vergiDairesi} {vergiNo} {kep} {site}

export const LEGAL_DOCS = {
  kvkk: 'KVKK Aydınlatma Metni',
  kosullar: 'Kullanım Koşulları',
  gizlilik: 'Gizlilik Politikası',
  cerez: 'Çerez Politikası',
  mesafeli: 'Mesafeli Satış Sözleşmesi',
}

export const LEGAL_DEFAULTS = {
  kvkk: `Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") 10. maddesi uyarınca, {marka} hizmetini sunan {unvan} ("Şirket") tarafından, veri sorumlusu sıfatıyla işlenen kişisel verileriniz hakkında sizi bilgilendirmek amacıyla hazırlanmıştır.

## 1. Veri sorumlusu

- Unvan: {unvan}
- Adres: {adres}
- E-posta: {eposta}
- KEP adresi: {kep}
- MERSİS no: {mersis}

## 2. İşlenen kişisel veriler

- **Kimlik ve iletişim:** ad soyad, e-posta adresi, telefon numarası, işletme (servis) adı.
- **Müşteri işlem:** abonelik ve deneme bilgileri, fatura ve ödeme kayıtları, destek talepleri.
- **İşlem güvenliği:** şifrenin geri döndürülemez özeti, oturum kayıtları, giriş denemeleri, IP adresi, iki adımlı doğrulama bilgileri, işlem geçmişi kayıtları.
- **Mesleki:** personel hesaplarında rol, işe giriş tarihi ve servis yöneticisinin girdiği diğer bilgiler.

## 3. İşleme amaçları

- Üyelik ve abonelik sözleşmesinin kurulması ve ifası, hizmetin sunulması,
- Hesap güvenliğinin sağlanması, yetkisiz erişimin önlenmesi ve kötüye kullanımın tespiti,
- Şifre sıfırlama, e-posta doğrulama ve abonelikle ilgili bildirimlerin gönderilmesi,
- Faturalandırma, muhasebe ve mali yükümlülüklerin yerine getirilmesi,
- Destek taleplerinin yanıtlanması, hizmetin geliştirilmesi,
- Yetkili kurum ve kuruluşların bilgi taleplerinin karşılanması.

## 4. Hukuki sebepler

Kişisel verileriniz KVKK 5/2 maddesinde sayılan; **sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması** (c), **veri sorumlusunun hukuki yükümlülüğünü yerine getirmesi** (ç), **bir hakkın tesisi, kullanılması veya korunması** (e) ve **temel hak ve özgürlüklerinize zarar vermemek kaydıyla meşru menfaat** (f) hukuki sebeplerine dayanılarak işlenir. Açık rızaya dayalı bir işleme yapılması gerektiğinde ayrıca rızanız alınır.

## 5. Toplama yöntemi

Veriler; kayıt ve giriş formları, panel içinde girdiğiniz bilgiler, e-posta ve telefon yoluyla iletişim ile hizmetin kullanımı sırasında otomatik yollarla (oturum çerezi, sunucu kayıtları) elektronik ortamda toplanır.

## 6. Aktarım

Kişisel verileriniz yalnızca yukarıdaki amaçlarla sınırlı olarak; barındırma (sunucu) ve e-posta gönderim hizmeti aldığımız tedarikçilere, ödeme ve muhasebe hizmeti sağlayıcılarına, hukuki danışmanlara ve talep halinde yetkili kamu kurum ve kuruluşlarına aktarılabilir. Hizmetin bazı bileşenleri yurt dışında bulunan sunucularda çalışıyorsa aktarım KVKK 9. maddesine uygun şekilde yapılır.

## 7. Servislerin müşteri verileri hakkında

Servislerin {marka} paneline girdiği **kendi müşterilerine ait veriler** (araç sahibi adı, telefonu, plaka, araç ve işlem bilgileri) bakımından veri sorumlusu ilgili **servistir**; Şirket bu verileri yalnızca servis adına ve onun talimatıyla, hizmetin sunulması amacıyla işleyen **veri işleyendir**. Bu verilerle ilgili başvurularınızı öncelikle aracınızı götürdüğünüz servise yapmanız gerekir.

## 8. Saklama süresi

Veriler, abonelik devam ettiği sürece ve sona ermesinden sonra ilgili mevzuatta öngörülen süreler (ör. Türk Ticaret Kanunu ve Vergi Usul Kanunu kapsamında 10 yıl) ile olası uyuşmazlıklar için zamanaşımı süresi boyunca saklanır; süre dolunca silinir, yok edilir veya anonim hale getirilir.

## 9. Haklarınız

KVKK 11. maddesi uyarınca; verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme, amacını ve amaca uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini, şartları oluştuğunda silinmesini veya yok edilmesini ve bu işlemlerin aktarılan kişilere bildirilmesini isteme, otomatik sistemlerle analiz sonucu aleyhinize bir sonuç çıkmasına itiraz etme ve kanuna aykırı işleme nedeniyle zarara uğramanız halinde zararın giderilmesini talep etme haklarına sahipsiniz.

Başvurularınızı Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ'e uygun olarak yazılı şekilde {adres} adresine, kayıtlı elektronik posta (KEP) ile {kep} adresine ya da sistemimizde kayıtlı e-posta adresinizden {eposta} adresine iletebilirsiniz. Başvurular en geç 30 gün içinde ücretsiz olarak sonuçlandırılır.`,

  kosullar: `Bu Kullanım Koşulları ("Sözleşme"), {unvan} ("Şirket") ile {marka} hizmetine kayıt olan işletme ("Kullanıcı") arasındaki ilişkiyi düzenler. Kayıt formundaki onay kutusunu işaretleyerek hesap oluşturan Kullanıcı bu koşulları kabul etmiş sayılır.

## 1. Hizmet

{marka}; oto servis ve tamirhanelerin randevu, iş emri, müşteri ve araç, stok, kasa, cari ve raporlama işlerini internet üzerinden yürütmesini sağlayan bulut tabanlı bir yazılım hizmetidir ("Hizmet"). Hizmet, tarayıcı üzerinden ve abonelik modeliyle sunulur; yazılımın mülkiyeti veya kaynak kodu devredilmez.

## 2. Hesap ve güvenlik

- Kayıt sırasında verilen bilgilerin doğru ve güncel olması Kullanıcının sorumluluğundadır.
- Hesabı açan kişi servisin **yöneticisi** sayılır; panelden eklediği personelin hesaplarından ve yetkilerinden kendisi sorumludur.
- Şifrelerin gizli tutulması Kullanıcıya aittir. Yetkisiz kullanım fark edildiğinde derhal Şirkete bildirilmelidir. İki adımlı doğrulamanın açılması önerilir.

## 3. Deneme süresi ve abonelik

- Yeni hesaplar, tanıtım sayfasında belirtilen süre boyunca ücretsiz deneme ile açılır; deneme için ödeme bilgisi istenmez.
- Deneme veya abonelik süresi dolduğunda kayıtlar silinmez; hesap yalnızca görüntülemeye açık hale gelir.
- Abonelik aylık, yıllık veya iki yıllık dönemlerle sunulur. Güncel fiyatlar tanıtım sayfasında yer alır ve KDV hariçtir.
- Ödeme yapılan dönem bitmeden yapılan fiyat değişiklikleri, o dönemi etkilemez.
- Satın alma koşulları ayrıca Mesafeli Satış Sözleşmesi'nde düzenlenmiştir.

## 4. Kullanıcının yükümlülükleri

- Hizmeti yürürlükteki mevzuata uygun şekilde ve yalnızca kendi işletmesinin işleri için kullanmak,
- Panele girdiği müşteri verileri bakımından **veri sorumlusu** olarak KVKK'dan doğan yükümlülükleri (aydınlatma, gerektiğinde açık rıza alma, başvuruları yanıtlama) yerine getirmek,
- Hizmetin güvenliğini tehlikeye atacak, aşırı yük oluşturacak veya başkalarının verilerine erişmeye yönelik girişimlerde bulunmamak,
- Hizmeti tersine mühendislik, kopyalama veya yeniden satış amacıyla kullanmamak.

## 5. Veri işleme (servislerin müşteri verileri)

- Kullanıcının panele girdiği müşteri ve araç verileri Kullanıcıya aittir; Şirket bu verileri yalnızca Hizmetin sunulması amacıyla ve Kullanıcının talimatı doğrultusunda işler (**veri işleyen**).
- Şirket bu verileri kendi amaçları için kullanmaz, satmaz ve yasal zorunluluk dışında üçüncü kişilere vermez.
- Şirket verilerin güvenliği için makul teknik ve idari tedbirleri alır (şifreli bağlantı, erişim kayıtları, yedekleme, servisler arası veri ayrımı).
- Şirket, Hizmetin sunulması için barındırma ve e-posta gibi alt hizmet sağlayıcılarından yararlanabilir.
- Bir veri ihlali fark edildiğinde Şirket, Kullanıcıyı gecikmeksizin bilgilendirir.
- Kullanıcı verilerini panelden dışa aktarabilir. Sözleşme sona erdikten sonra veriler, yasal saklama yükümlülükleri saklı kalmak kaydıyla makul bir süre içinde silinir.

## 6. Hizmet seviyesi ve sorumluluk

- Şirket Hizmetin kesintisiz ve hatasız çalışması için makul çabayı gösterir; ancak bakım, güncelleme, altyapı sağlayıcısı arızaları ve mücbir sebepler nedeniyle yaşanan kesintilerden sorumlu tutulamaz.
- Hizmet "olduğu gibi" sunulur. Şirketin bu Sözleşmeden doğan toplam sorumluluğu, kasıt ve ağır kusur halleri hariç, zarara yol açan olaydan önceki 12 ay içinde Kullanıcının ödediği abonelik bedeliyle sınırlıdır.
- Kullanıcının girdiği verilerin doğruluğu, bunlara dayanarak verdiği ticari kararlar ve düzenlediği belgeler Kullanıcının sorumluluğundadır. Hizmet resmi muhasebe veya e-fatura sistemi yerine geçmez.

## 7. Askıya alma ve fesih

- Kullanıcı aboneliğini dilediği zaman yenilememe yoluyla sona erdirebilir.
- Şirket; ödeme yapılmaması, bu koşulların ağır ihlali, hukuka aykırı kullanım veya güvenlik tehdidi hallerinde hesabı askıya alabilir veya Sözleşmeyi feshedebilir. Askıya alma halinde veriler silinmez.

## 8. Fikri mülkiyet

Yazılım, tasarım, marka ve içerikler Şirkete aittir. Kullanıcıya yalnızca abonelik süresince, devredilemez ve münhasır olmayan bir kullanım hakkı tanınır.

## 9. Değişiklikler

Şirket bu koşulları güncelleyebilir. Önemli değişiklikler panel veya e-posta yoluyla duyurulur; değişiklikten sonra Hizmetin kullanılmaya devam edilmesi yeni koşulların kabulü anlamına gelir.

## 10. Uygulanacak hukuk ve yetki

Bu Sözleşmeye Türkiye Cumhuriyeti hukuku uygulanır. Uyuşmazlıklarda {adres} adresinin bağlı olduğu yer mahkemeleri ve icra daireleri yetkilidir.

## 11. İletişim

- Unvan: {unvan}
- Adres: {adres}
- E-posta: {eposta}
- Telefon: {telefon}`,

  gizlilik: `{unvan} olarak {marka} hizmetini kullanan işletmelerin ve ziyaretçilerin gizliliğine önem veriyoruz. Bu politika, hangi bilgileri neden topladığımızı ve nasıl koruduğumuzu özetler. Kişisel verilerinizin işlenmesine ilişkin ayrıntılı bilgi KVKK Aydınlatma Metni'nde yer alır.

## Topladığımız bilgiler

- Kayıt ve hesap bilgileri (ad, e-posta, işletme adı, telefon),
- Panelde girdiğiniz işletme verileri (müşteri, araç, iş emri, stok, kasa kayıtları),
- Güvenlik kayıtları (giriş zamanları, IP adresi, başarısız giriş denemeleri),
- Destek yazışmaları.

## Bilgileri nasıl kullanıyoruz

- Hizmeti sunmak, hesabınızı korumak ve size abonelikle ilgili bildirimler göndermek için,
- Teknik sorunları gidermek ve hizmeti geliştirmek için.

Verilerinizi **satmıyoruz**, reklam amacıyla üçüncü kişilerle paylaşmıyoruz.

## İşletme verileriniz size aittir

Panele girdiğiniz müşteri ve araç bilgileri işletmenize aittir. Bu verilere yalnızca hizmeti sunmak ve sizin talebinizle destek vermek için erişilir. Verilerinizi istediğiniz zaman panelden dışa aktarabilirsiniz.

## Güvenlik

- Bağlantılar şifrelidir (HTTPS).
- Şifreler geri döndürülemez biçimde saklanır; iki adımlı doğrulama desteklenir.
- Her işletmenin verisi diğerlerinden ayrı tutulur; panelde yapılan işlemler kayıt altına alınır.
- Veriler düzenli olarak yedeklenir.

## E-postalar

Size yalnızca hizmetle ilgili zorunlu e-postalar (doğrulama, şifre sıfırlama, güvenlik ve abonelik bildirimleri) gönderilir. Pazarlama e-postası göndermek için ayrıca izninizi alırız.

## Çerezler

Yalnızca oturumunuzu açık tutmak için zorunlu çerez kullanıyoruz. Ayrıntılar Çerez Politikası'ndadır.

## İletişim

Gizlilikle ilgili sorularınız için {eposta} adresine yazabilirsiniz.`,

  cerez: `Bu politika, {marka} internet sitesinde ve panelinde kullanılan çerezleri açıklar.

## Çerez nedir?

Çerezler, bir siteyi ziyaret ettiğinizde tarayıcınıza kaydedilen küçük metin dosyalarıdır.

## Kullandığımız çerezler

Yalnızca hizmetin çalışması için **zorunlu** çerezler kullanıyoruz:

- **Oturum çerezi:** giriş yaptıktan sonra oturumunuzu açık tutar. Süresi en fazla 30 gündür; çıkış yaptığınızda silinir. Yalnızca sunucuya gönderilir, sayfa içindeki kodlar tarafından okunamaz.
- **Yönetim oturum çerezi:** yalnızca platform yöneticilerinin girişinde kullanılır.

Reklam, pazarlama, sosyal medya veya ziyaretçi analizi (istatistik) çerezi **kullanmıyoruz**. Zorunlu çerezler hizmetin sunulması için gerekli olduğundan ayrıca onay istenmez.

## Tarayıcı depolama alanı

Bazı ekran tercihleri (ör. açık bırakılan sekme) cihazınızın tarayıcı depolama alanında tutulabilir; bu bilgiler sunucuya gönderilmez.

## Çerezleri yönetme

Tarayıcı ayarlarınızdan çerezleri silebilir veya engelleyebilirsiniz. Zorunlu çerezleri engellerseniz panele giriş yapamazsınız.

## İletişim

Sorularınız için {eposta} adresine yazabilirsiniz.`,

  mesafeli: `## 1. Taraflar

**Satıcı (Hizmet sağlayıcı)**

- Unvan: {unvan}
- Adres: {adres}
- Telefon: {telefon}
- E-posta: {eposta}
- Vergi dairesi / no: {vergiDairesi} / {vergiNo}
- MERSİS no: {mersis}

**Alıcı:** {marka} hizmetine kayıt olarak abonelik satın alan gerçek veya tüzel kişi. Alıcının bilgileri kayıt ve sipariş sırasında verdiği bilgilerdir.

## 2. Konu

Bu sözleşme, Alıcının Satıcıya ait internet sitesi üzerinden elektronik ortamda satın aldığı {marka} yazılım hizmeti aboneliğinin satışı ve ifasına ilişkin olarak, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği (Alıcının tüketici olduğu hallerde) ile 6098 sayılı Türk Borçlar Kanunu hükümleri uyarınca tarafların hak ve yükümlülüklerini düzenler.

## 3. Hizmetin özellikleri ve bedeli

- **Hizmet:** {marka} bulut tabanlı oto servis yönetim yazılımı; tüm modüller dahil tek paket, kullanıcı sayısı sınırı yoktur.
- **Abonelik dönemleri:** aylık, yıllık veya iki yıllık. Seçilen dönem ve tutar sipariş sırasında ve faturada gösterilir.
- **Bedel:** tanıtım sayfasında ilan edilen ve sipariş anında geçerli olan fiyattır. Fiyatlara KDV dahil değildir; KDV ayrıca faturalandırılır.
- **Ödeme:** banka havalesi/EFT veya sitede sunulan diğer ödeme yöntemleriyle peşin olarak yapılır.

## 4. İfa (hizmetin sunulması)

Hizmet, ödemenin Satıcının hesabına geçmesini takiben Alıcının hesabında abonelik döneminin başlatılmasıyla derhal ve elektronik ortamda ifa edilir. Fiziksel teslimat yapılmaz. Abonelik süresi, başlatıldığı tarihten itibaren seçilen dönem kadardır.

## 5. Cayma hakkı

Alıcı tüketici ise, Mesafeli Sözleşmeler Yönetmeliği 15. maddesinin (ğ) bendi uyarınca **elektronik ortamda anında ifa edilen hizmetler** ile ifasına Alıcının onayıyla cayma süresi dolmadan başlanan hizmetlerde cayma hakkı kullanılamaz. Alıcı, siparişi onaylayarak hizmetin ödemeden sonra derhal başlatılmasını kabul ettiğini ve bu nedenle cayma hakkının bulunmadığını bildiğini beyan eder.

Ücretsiz deneme süresi, Alıcının hizmeti satın almadan önce inceleyebilmesi için sunulur.

Alıcının tacir olduğu (işletmesi adına satın aldığı) hallerde tüketici mevzuatındaki cayma hakkı uygulanmaz.

## 6. Yenileme ve sona erme

- Abonelik, süresi sonunda Alıcı yeni bir dönem için ödeme yapmadıkça kendiliğinden yenilenmez.
- Süre dolduğunda veriler silinmez; hesap görüntülemeye açık kalır.
- Dönem içinde aboneliğin sona erdirilmesi halinde, Satıcının kusurundan kaynaklanan durumlar dışında, kullanılmayan süre için bedel iadesi yapılmaz.

## 7. Satıcının yükümlülükleri

Satıcı, hizmeti sözleşmede ve Kullanım Koşulları'nda belirtilen niteliklere uygun olarak sunmakla, faturayı düzenlemekle ve Alıcının verilerini KVKK Aydınlatma Metni ile Kullanım Koşulları'na uygun olarak korumakla yükümlüdür.

## 8. Alıcının yükümlülükleri

Alıcı, sipariş sırasında verdiği bilgilerin doğru olduğunu, ön bilgilendirme ve bu sözleşmeyi okuyup kabul ettiğini ve hizmeti Kullanım Koşulları'na uygun kullanacağını kabul eder.

## 9. Uyuşmazlıkların çözümü

Alıcı tüketici ise; şikâyet ve itirazlarını, Ticaret Bakanlığınca her yıl ilan edilen parasal sınırlar dahilinde yerleşim yerindeki veya hizmeti satın aldığı yerdeki **Tüketici Hakem Heyetine** ya da **Tüketici Mahkemesine** iletebilir. Diğer hallerde {adres} adresinin bağlı olduğu yer mahkemeleri ve icra daireleri yetkilidir.

## 10. Yürürlük

Alıcı, siparişi onaylamakla bu sözleşmenin tüm koşullarını kabul etmiş sayılır. Sözleşme, sipariş tarihinde yürürlüğe girer ve elektronik ortamda saklanır; Alıcı talep ettiğinde bir kopyası e-posta ile gönderilir.`,
}

const MISSING = (k) => `[${k} girilmedi]`

// Yer tutucuları şirket bilgileriyle doldurur; boş olanlar köşeli parantezle işaretlenir
export function fillLegal(text, company = {}, brand = 'OtoTakip') {
  const map = {
    marka: brand,
    unvan: company.title || MISSING('şirket unvanı'),
    adres: company.address || MISSING('adres'),
    eposta: company.email || MISSING('e-posta'),
    telefon: company.phone || MISSING('telefon'),
    mersis: company.mersis || MISSING('MERSİS no'),
    vergiDairesi: company.taxOffice || MISSING('vergi dairesi'),
    vergiNo: company.taxNo || MISSING('vergi no'),
    kep: company.kep || MISSING('KEP adresi'),
    site: company.website || MISSING('site adresi'),
  }
  return String(text ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m))
}
