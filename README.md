# OtoTakip

Oto servis ve tamirhaneler için yönetim yazılımı: tanıtım sitesi + randevu, iş emri, iş akışı, müşteri/araç, stok ve kasa modüllü panel.

## Teknoloji

- **Frontend:** React 19, Vite, Tailwind CSS 4, React Router
- **Backend:** Node.js (≥ 22.5) + Express 5, Node'un yerleşik SQLite modülü (`node:sqlite`)
- **Kimlik doğrulama:** e-posta + şifre (scrypt ile özetlenir), httpOnly çerezde oturum

## Çalıştırma

```bash
npm install
npm run dev
```

- Site: http://localhost:5173
- API: http://localhost:3001 (Vite, `/api` isteklerini buraya yönlendirir)

Kayıt olurken "Örnek verilerle başla" seçilirse hesap demo verileriyle açılır.

## Testler

`npm test` — ek paket gerekmez (`node:test`), birkaç saniye sürer. Her test dosyası geçici veritabanıyla kendi sunucusunu açar; gerçek veritabanına, `.env`'e ve e-postaya dokunmaz. Çalışan geliştirme sunucusunu kapatmak gerekmez.

- `tests/giris.test.js`: kayıt, oturum, abonelik, iki adımlı doğrulama, platform yönetimi, kaba kuvvet koruması
- `tests/ayrim.test.js`: servisler arası veri ayrımı, rol yetkileri, müşteri portalı, KVKK silme
- `tests/finans.test.js`: iş emri, stok, kasa, cari, parça siparişi, teklif
- `tests/yayin.test.js`: yayın kipi, güvenlik başlıkları, dosya sızıntısı
- `tests/yedek.test.js`: yedek alma, saklama, geri yükleme

Ekranlar (arayüz) test edilmez. Yeni bir `shop_id`'li uç eklenince `ayrim.test.js` listesine de ekleyin. Yayından önce testlerin tamamı geçmelidir.

## Üretim

Sunucuya kurulum, güncelleme ve yayın kontrol listesi: **[deploy/REHBER.md](deploy/REHBER.md)** (Ubuntu, Caddy ile HTTPS, systemd). Yerelde yayın kipini denemek için: `npm run build`, sonra `NODE_ENV=production npm start`.

Express hem API'yi hem de `dist/` klasöründeki derlenmiş siteyi sunar. Üretimde HTTPS arkasında çalıştırın (oturum çerezi `Secure` olarak işaretlenir).

## E-posta

Şifre sıfırlama, e-posta doğrulama ve bildirimler SMTP ile gönderilir. Kullandığımız sağlayıcı **Hostinger Email** (`smtp.hostinger.com`, port 465 SSL ya da 587 STARTTLS; kullanıcı adı e-posta adresinin tamamı, şifre o e-posta hesabının şifresi). Başka bir SMTP sağlayıcısına (Brevo, Amazon SES vb.) geçmek için yalnızca `.env` değişir.

Hostinger kurulumu: hPanel › E-postalar bölümünden alan adına e-posta hizmetini etkinleştirin ve gönderim için bir hesap açın (ör. `bildirim@alanadiniz.com`). Alan adı Hostinger'daysa MX, SPF ve DKIM kayıtları kendiliğinden eklenir; başka firmadaysa hPanel'in gösterdiği kayıtları o firmanın DNS ayarlarına girin. Ek olarak bir DMARC kaydı (`_dmarc` TXT: `v=DMARC1; p=none; rua=mailto:…`) ekleyin. Hostinger'ın günlük gönderim sınırı pakete göre değişir; servis sayısı arttıkça kontrol edin.

Ayarlar proje klasöründeki **`.env`** dosyasından okunur (`.env.example` dosyasını `.env` adıyla kopyalayıp doldurun; `.env` paylaşılmaz, git'e girmez). Değişiklikten sonra sunucuyu yeniden başlatın. Ayarları denemek için:

```bash
npm run mail:test -- sizin@adresiniz.com
```

Komut önce SMTP girişini dener, sonra deneme e-postası gönderir; hata olursa nedenini ve çözümünü yazar. Ortam değişkenleri:

| Değişken | Açıklama |
|---|---|
| `APP_URL` | E-postadaki bağlantıların adresi, ör. `https://ototakip.com.tr` (geliştirmede `http://localhost:5173`) |
| `SMTP_HOST`, `SMTP_PORT` | Sağlayıcının SMTP sunucusu ve portu (genelde 587) |
| `SMTP_USER`, `SMTP_PASS` | SMTP kullanıcı adı ve şifresi/anahtarı |
| `SMTP_SECURE` | Port 465 kullanılıyorsa `true` |
| `MAIL_FROM` | Gönderen, ör. `OtoTakip <bildirim@ototakip.com.tr>` |

`SMTP_HOST` tanımlı değilse e-posta **gönderilmez**; `data/mail-outbox/` klasörüne `.html` dosyası olarak yazılır ve sunucu konsolunda bağlantısıyla gösterilir (geliştirme için). Alan adınızda SPF ve DKIM kayıtlarını sağlayıcının verdiği şekilde ekleyin; yoksa e-postalar istenmeyen klasörüne düşer.

Gönderilen e-postalar:

- **Hoş geldiniz + e-posta doğrulama** (kayıtta). Doğrulanana kadar panelde uyarı ve "tekrar gönder" düğmesi çıkar; panel kullanımı engellenmez. Yeni personele ve e-postası değişen personele de doğrulama gider. Bu özellikten önce açılmış hesaplar doğrulanmış sayılır.
- **Şifremi unuttum:** girişteki bağlantıyla istenir. Yanıt e-postanın kayıtlı olup olmadığını belli etmez. Bağlantı 1 saat geçerli ve tek kullanımlıktır; kullanılınca tüm oturumlar kapanır. Sınırlar: IP başına 15 dakikada 5 istek, hesap başına saatte 3 e-posta.
- **Şifreniz değiştirildi:** kullanıcı şifresini değiştirdiğinde, e-postayla sıfırladığında ya da yönetim sıfırladığında (şifre e-postayla gönderilmez).
- **Deneme bitiyor:** deneme bitimine 3 gün kala servis sahibine bir kez (sunucu 6 saatte bir kontrol eder; yönetim süreyi uzatırsa yeniden gönderilebilir).

Bağlantı anahtarları veritabanında yalnızca sha256 özetiyle tutulur (`auth_tokens`); sayfa açılınca adres çubuğundan silinir.

## Veri

- Veritabanı: `data/ototakip.db` (yolu `DB_PATH` ortam değişkeniyle değiştirilebilir). Sıfırlamak için sunucuyu durdurup `data/` klasörünü silin.
- Her servis (kullanıcı hesabı) yalnızca kendi verisini görür; tüm sorgular `shop_id` ile sınırlanır.
- Stok düşümü, iade ve tahsilat sunucuda tek transaction içinde yapılır.

### Yedekler

- Sunucu çalışırken veritabanının yedeği günde bir kez `data/yedek` klasörüne alınır (`server/backup.js`); her yedek açılıp `integrity_check` ile denetlenir. Saklama: son 14 günlük, 8 haftalık, 10 elle alınan yedek. Klasördeki diğer dosyalara dokunulmaz.
- **Yönetim › Yedekler**: durum, "Şimdi yedek al", indirme (yönetici şifresi istenir). Alma ve indirme platform işlem kaydına yazılır.
- `BACKUP_COPY_DIR` (`.env`) tanımlıysa her yedeğin ikinci kopyası oraya yazılır. Tanımlı değilse yedekler veritabanıyla aynı disktedir; disk arızasına karşı korumaz. `BACKUP_DIR` ana yedek klasörünü değiştirir.
- Yedek dosyaları şifrelenmez. Silinen servis ve anonimleştirilen müşteri verileri eski yedeklerde kalır; elle alınan ve "geri-yukleme-oncesi" dosyaları süreyle silinmez.
- **Geri yükleme:** sunucuyu durdurun, `npm run yedek:geri -- data/yedek/<dosya>.db` çalıştırın, sunucuyu başlatın. Önceki veritabanı `geri-yukleme-oncesi-…` adıyla saklanır, açık oturumlar kapatılır. Sunucu çalışıyorsa komut işlem yapmadan durur. Geri yüklemeden sonra, yedekten sonra yapılmış silme/anonimleştirme işlemlerini tekrarlayın.

## Personel ve roller

Kayıt olan kişi servisin **sahibi** ve **Yönetici**dir. Yönetici, Personel sayfasından çalışan ekler, rol verir, şifre belirler ve hesapları pasifleştirir.

| Yetki | Yönetici | Servis Danışmanı | Usta | Kasa/Muhasebe |
| --- | :-: | :-: | :-: | :-: |
| Personel yönetimi, örnek veri yükleme, işlem geçmişi | ✓ | | | |
| Müşteri/araç, randevu, stok düzenleme | ✓ | ✓ | | |
| İş emri açma/silme, usta atama | ✓ | ✓ | | |
| İş emri durumu, parça/işçilik ekleme | ✓ | ✓ | ✓ | |
| Tahsilat | ✓ | ✓ | | ✓ |
| Kasayı görme ve düzenleme | ✓ | | | ✓ |

- Tüm roller servisin müşteri, iş emri, randevu ve stok bilgilerini görebilir; kasa hareketleri yalnızca yetkili rollere gönderilir.
- Yetki tanımları tek dosyada: `src/roles.js` (sunucu ve arayüz birlikte kullanır). Asıl kontrol sunucudadır.
- Servis sahibinin rolü değiştirilemez, sahibi pasifleştirilemez; kimse kendi rolünü değiştiremez.
- Pasifleştirilen veya şifresi sıfırlanan personelin açık oturumları kapanır; pasif personelin teslim edilmemiş işlerindeki ataması kaldırılır.
- Herkes kendi şifresini "Şifremi değiştir" ile değiştirebilir.

## İşlem geçmişi

Her değişiklik `audit_log` tablosuna, değişikliği yapan işlemle aynı transaction içinde yazılır. İşlem başarısız olursa kayıt da oluşmaz.

- **Kaydedilenler:** ekleme, güncelleme (alan alan önce → sonra), silme; iş emri açma, durum ve usta değişikliği, parça/işçilik ekleme-çıkarma (stok hareketiyle), tahsilat; personel değişiklikleri; giriş, çıkış, başarısız giriş denemeleri (IP ile), şifre değişikliği; örnek veri yükleme.
- **Görüntüleme:** "İşlem Geçmişi" sayfası yalnızca yöneticiye açıktır (personel, kayıt türü, işlem, tarih ve metinle filtrelenebilir). Her iş emrinin kendi zaman çizelgesi, iş emrini açan pencerede herkese görünür.
- Kayıtlar değiştirilemez ve silinemez; API'de bunun için bir yol yoktur. Şifreler hiçbir zaman yazılmaz.
- İşlemi yapanın adı ve rolü o anki haliyle saklanır; kişi sonradan yeniden adlandırılsa da geçmiş doğru kalır.
- Örnek verileri yüklemek geçmişi silmez.
- Saklama süresi sınırsızdır. Tablo çok büyürse eski kayıtları arşivleyen bir görev eklenmelidir.

## Müşteri portalı

Müşteri, kendisine gönderilen kişisel bağlantıyla (`/portal/<anahtar>`) giriş yapmadan şunları görür: araçları, serviste olan araçlarının durumu (Kabul edildi → İşlemde → Teslime hazır → Teslim edildi), iş emri kalemleri ve KDV'li tutarlar, yaklaşan randevular ve geçmiş servisler. Sayfa açıkken dakikada bir kendini yeniler.

- **Bağlantı:** Müşteri & Araç sayfasında karttaki "Portal" butonundan oluşturulur, kopyalanır veya WhatsApp ile gönderilir. Yönetici ve danışman yapabilir. Bağlantı yenilenince eskisi, iptal edilince tamamı geçersiz olur. Her işlem geçmişe yazılır.
- **Onay:** Müşteri, kalemi olan ve ödenmemiş bir iş emrini "Onaylıyorum" ile onaylayabilir. Onay panelde iş emrinde görünür ve geçmişe yazılır. Onaydan sonra kalem eklenir veya çıkarılırsa tutar değiştiği için onay kendiliğinden kalkar.
- **Güvenlik:** Anahtar 192 bit rastgeledir. Yanıtta yalnızca o müşterinin bilgileri bulunur; alış fiyatları, stok, personel ve diğer müşteriler gösterilmez. Sayfa `noindex` ve `no-referrer` ile işaretlidir. IP başına dakikada 60 istek sınırı vardır. Bağlantının süresi dolmaz; gerektiğinde yenilenmelidir.
- "WhatsApp ile Bildir" mesajına, müşterinin bağlantısı varsa portal adresi eklenir.

### Telefon ve şifreyle giriş (Müşteri Girişi)

Bağlantıya ek olarak müşteri **`/portal/giris`** adresinden telefon numarası ve şifresiyle girebilir (tanıtım sayfasında "Müşteri Girişi" bağlantısı var). Giriş yapınca `/portal` adresinde aynı portal açılır; sağ üstte Çıkış düğmesi vardır.

- **Şifre:** servis, müşterinin portal penceresinde "Şifre oluştur ve girişi aç" ile 8 karakterlik bir şifre üretir (bir kez gösterilir) ve giriş bilgilerini WhatsApp ile gönderebilir. Müşteri de bağlantıyla açtığı portalda kendi şifresini belirleyebilir; giriş yaptıktan sonra "Şifremi değiştir" ile (mevcut şifresini girerek) değiştirebilir. Şifre değişince müşterinin diğer cihazlardaki oturumları kapanır. "Girişi kapat" şifreyi siler ve oturumları kapatır (bağlantı varsa çalışmaya devam eder).
- **Telefon eşleştirme:** "0532 111 22 33", "05321112233", "+90 532 111 2233" aynı numara sayılır.
- **Servis kodu:** her servisin 6 karakterlik kodu vardır (portal penceresinde ve müşteri portalında görünür). Aynı telefon ve şifre birden fazla serviste eşleşirse giriş ekranı servis kodunu ister.
- **Güvenlik:** şifreler scrypt ile özetlenir; oturum çerezi servis panelinden ayrıdır (`ototakip_portal`, yalnızca `/api/portal`, 30 gün). Hatalı denemeler IP başına 15 dakikada 10, telefon başına saatte 10 ile sınırlıdır. Girişler ve şifre değişiklikleri servisin işlem geçmişine yazılır.

## Servis bilgileri

Yönetici, "Servis Bilgileri" sayfasından servis adı, telefon, WhatsApp, e-posta, adres, çalışma saatleri, vergi dairesi/no ve iş emri alt notunu girer. Bilgiler eksikse özet ekranında yöneticiye hatırlatma çıkar.

| Bilgi | Müşteri portalı | Yazdırılan iş emri | WhatsApp mesajı |
| --- | :-: | :-: | :-: |
| Servis adı | ✓ | ✓ | ✓ (imza) |
| Telefon, WhatsApp | ✓ (Ara / WhatsApp butonları) | ✓ (telefon) | |
| Adres, şehir | ✓ (Yol tarifi) | ✓ | |
| Çalışma saatleri | ✓ | | ✓ (araç hazır mesajında) |
| E-posta | ✓ | ✓ | |
| Vergi dairesi/no, alt not | | ✓ | |

Vergi bilgisi ve alt not müşteri portalına gönderilmez. Değişiklikler işlem geçmişine alan alan yazılır.

### Logo

Servis Bilgileri sayfasından yüklenir (yalnızca yönetici). Logo; müşteri portalının başlığında, yazdırılan iş emrinde ve panelin yan menüsünde görünür.

- Seçilen görsel (PNG, JPEG, WebP veya SVG, en fazla 10 MB) **tarayıcıda** en uzun kenarı 600 px olacak şekilde küçültülür ve PNG'ye (çok büyükse JPEG'e) çevrilir. Sunucuya SVG gitmez.
- Sunucu en fazla 512 KB kabul eder ve dosya türünü istemcinin bildirdiğine değil dosyanın ilk baytlarına bakarak belirler; yalnızca PNG, JPEG ve WebP saklanır.
- Logo, yedeklemeyi tek dosyada tutmak için veritabanında (`shop_logos`) saklanır.
- `GET /api/shop/logo/:servisId` herkese açıktır (portal ve yazdırma oturumsuz gösterebilsin diye); `nosniff` ve kısıtlayıcı CSP başlıklarıyla sunulur. Adres sürüm içerdiği için uzun süre önbelleğe alınır.

## Ayarlar merkezi

Yan menüdeki **Ayarlar**, solda gruplanmış bölümlerden oluşur. Güvenlik ve KVKK herkese, diğerleri yalnızca yöneticiye açıktır. Ayarlar `shop_config` tablosunda saklanır, varsayılanları ve doğrulama mantığı `src/config.js` ile `server/config.js` dosyalarındadır. Her değişiklik işlem geçmişine yazılır.

| Bölüm | Ne yapar |
| --- | --- |
| Servis profili | Ad, iletişim, adres, vergi bilgisi, belge alt notu, logo |
| Hizmet kataloğu | Periyodik hizmetler (aralık, kaç gün önce hatırlatılacağı, fiyat). İşçilik eklerken katalogdan seçilir |
| Tutanak alanları | Araç kabul tutanağında görünecek alanlar, özel alanlar, sabit metin blokları |
| Mesaj şablonları | Randevu, durum değişikliği, hatırlatma ve kampanya mesajları (`{ad}`, `{plaka}`, `{tutar}`… değişkenleri) |
| Muhasebe ayarları | Varsayılan KDV oranı (iş emrinde saklanır; eski iş emirleri değişmez), iskonto alanı, parça kâr marjı önerisi |
| İş emri durumları | Ad, renk ve WhatsApp mesajı. "Parça bekleniyor" gibi ara durumlar veya iptal durumu eklenebilir. Yerleşik 4 durum silinemez, kullanımdaki durum silinemez |
| İK ayarları | Kıdeme göre yıllık izin, devamsızlık kesintisi, resmi tatiller (sabit tatiller her yıl, dini bayramlar yalnızca 2026 için otomatik eklenir) |
| İki adımlı doğrulama | TOTP (Google/Microsoft Authenticator), 8 tek kullanımlık kurtarma kodu |
| KVKK bilgisi | Sistemin yaptıkları ve servisin yapması gerekenler |

## Diğer eklemeler

- **Mesajlar:** Toplu WhatsApp gönderimi, zamanı yaklaşan bakım hatırlatmaları ve gönderim geçmişi (`message_log`). WhatsApp otomatik toplu gönderime izin vermediği için her mesaj wa.me ile açılır ve kullanıcı onaylar.
- **Müşteriler / Araçlar:** Aranabilir, sayfalı tablolar. Müşteride adres, vergi no ve not; araçta varyant, motor, vites, şasi no, motor no, yakıt, renk ve not alanları var. Araç detayında periyodik hizmet takvimi görünür.
- **Marka / model seçimi:** `src/vehicleCatalog.js` içinde 101 marka ve 1360 model var (otomobil, hafif ticari, motosiklet). Marka, model, varyant, renk ve motor alanları aranabilir listedir; listede olmayan değer yazılabilir. Varyant önerileri servisin önceki kayıtlarından gelir.
- **Motor seçimi:** `src/vehicleEngines.js` içinde yaygın 166 model için kuşak/yıl aralığıyla motorlar var. Liste marka + model + model yılına (seçiliyse yakıt ve vitese) göre süzülür; motor seçilince yakıt ve (tek seçenekse) vites dolar. Verisi olmayan modellerde servisin kayıtlı motorları önerilir. Yeni model eklemek için dosyadaki satır biçimine bakın.
- **Ruhsat / plaka tarama — varsayılan kapalı ("Geliştiriliyor"):** `scan` adlı servise özel özelliktir. Kapalıyken düğmeler pasif görünür ve sunucu ucu 403 döner; Anthropic'e istek gitmez, ücret oluşmaz. Açmak için `.env`'e `ANTHROPIC_API_KEY` ekleyin ve Yönetim › Servisler'den ilgili serviste açın. Açıkken: araç formundaki "Ruhsat Tara" ve "Plaka Tara" fotoğrafı okuyup alanları doldurur (doldurulan alanlar yeşil çerçeveyle işaretlenir; ruhsattaki sahip adı kayıtlı bir müşteriyle birebir eşleşirse müşteri de seçilir). Fotoğraf `POST /api/scan/ruhsat|plaka` ile sunucuya, oradan Claude'a (Anthropic API, `claude-opus-5-5`) gönderilir; sunucu fotoğrafı saklamaz. Çalışması için sunucu ortamında `ANTHROPIC_API_KEY` tanımlı olmalıdır; yoksa düğmeler "etkin değil" mesajı verir. Dükkân başına saatte 60 okuma sınırı vardır. Her okuma Anthropic hesabından ücretlendirilir.
- **Genel arama:** Üst çubukta Ctrl+K ile müşteri, plaka ve iş emri araması.
- **Araç kabul tutanağı:** İş emri penceresinden doldurulur ve yazdırılır (`src/printIntake.js`).
- **Personel İK:** Telefon, maaş ve işe giriş tarihi; aylık puantaj tablosu; bordro ön hesabı ("Kasaya işle" ile gider kaydı). Bordro SGK ve vergi hesaplamaz.
- **KVKK işlemleri:** Müşteri penceresinde "Verilerini indir" (JSON) ve "Anonimleştir" (yalnızca yönetici). Anonimleştirme kişisel verileri siler, işlem geçmişindeki ad, telefon ve plakayı maskeler; iş emri tutarları korunur.

## Teklif, satın alma ve finans

| Sayfa | Ne yapar | Yetki |
| --- | --- | --- |
| Teklifler | Parça ve işçilik kalemli fiyat teklifi; yazdırma, WhatsApp ile gönderme, telefonla gelen onay/red, **iş emrine çevirme** (parçalar o anda stoktan düşer). Gönderilen teklif müşteri portalında görünür; müşteri onaylar veya reddeder. Süresi dolan teklif onaylanamaz. | Yönetici, danışman |
| Yedek Parçalar | Parça kartı: ad, stok kodu, marka, birim, alış fiyatı, satış fiyatı (**sabit** ya da **kâr marjı %** — marjda alış fiyatı değişince satış fiyatı kendiliğinden güncellenir), tedarikçi, stok, kritik seviye, not | Stok yetkisi |
| Parça Siparişleri | Tedarikçi: kayıtlı firma, **kayıtsız parçacı** (isim yazılır) ya da **henüz seçilmedi** (fiyat soruluyor → "Sipariş verilecek"). İsteğe bağlı **iş emrine bağlama**. Parçalar serbest yazılır (ad, parça no, adet, fiyat); stok kartı adıyla eşleşen parça teslimde stoğa girer. **Teslim al** tamamı ya da kısmi (gelen adet girilir → "Kısmi gelen"). Beklenen teslim ve **ödeme vadesi**; siparişten **ödeme** (nakit/kart/havale). Sekmeler: Tümü, Sipariş verilecek, Bekleniyor, Kısmi gelen, Teslim alındı, Borcu açık. | Stok yetkisi (ödeme: kasa yetkisi) |
| Tedarikçiler | Firma, vergi no, adres, yetkili kişi, telefon, e-posta; toplam borcumuz, son ödeme, bakiye; hesap hareketleri ve siparişler; **Ödeme yap**, **Borç ekle** (açılış borcu) | Stok yetkisi (para: cari) |
| Cari | Yalnızca müşteriler: toplam borç, toplam tahsilat, net bakiye; **Müşteri bakiyeleri** ve **Tüm hareketler** sekmeleri; "Tahsilat / Borç Ekle" (tahsilatta ödeme türü); ekstre, WhatsApp ile borç hatırlatma. Elle girilen hatalı hareket silinebilir (kasa kaydıyla birlikte); iş emri kaynaklı hareket silinmez. | Yönetici, muhasebe |
| Kasa | Seçilen **gün**: toplam tahsilat, ödenen, net kasa; tahsilatın nakit / kart / havale dağılımı; gider ve borç (tedarikçiye ödenen, tedarikçiden alınan parça, müşteriye yazılan veresiye); günün hareketleri; tahsilat bekleyen iş emirleri | Kasa yetkisi |
| Gelir / Gider | Seçilen **ay**: aylık gelir, gider, açık iş emri, açılan borç; gider dökümü (tedarikçi ödemeleri, personel maaşı, diğer giderler); günlük tahsilat grafiği; iş emri durumları; elle girilen gelir/giderler (kira, fatura…) | Kasa yetkisi |
| Raporlar | Sekmeler: Günlük kasa, Aylık özet (ciro, tahsilat, yeni borç, iş emri), Tahsilat grafiği, İş emri durumları, Detaylı rapor (dönem seçimi, işçilik/parça/personel/müşteri analizi, CSV) | Yönetici, muhasebe |

- **Tahsilat:** İş emrinde "Tahsil Et" penceresinde ödeme türü seçilir: Nakit, Kart, Havale / EFT (kasaya girer) ya da **Veresiye** (tutar müşterinin carisine borç yazılır, iş emri kapanır; ödeyince Cari'den "Tahsilat" girilir).
- **Tedarikçi borcu:** teslim alınan parçaların tutarı − ödemeler. Siparişten yapılan ödeme o siparişe; Tedarikçiler ekranından yapılan genel ödeme en eski açık siparişlerden başlayarak dağıtılır. Kayıtsız parçacının borcu yalnızca siparişte izlenir.
- Kasa kayıtlarında ödeme türü (`cash.method`) tutulur; eski gelir kayıtları "Nakit" sayılır.
- Grafik renkleri koyu temada renk körlüğü ve kontrast kontrollerinden geçen paletten alınır; her grafiğin "Tablo" görünümü vardır.

## Platform yönetimi (abonelikler)

OtoTakip'i işleten kişinin paneli: **`/yonetim`**. Servis hesaplarından tamamen ayrıdır (ayrı tablo, ayrı çerez; çerez yalnızca `/api/admin` yolunda geçerli, 12 saat).

- **Yönetici oluşturma / şifre sıfırlama** (sunucuda): `npm run admin -- eposta@alanadi.com "Ad Soyad"` — şifre rastgele üretilir ve bir kez yazdırılır. Hesap varsa şifre yenilenir, açık oturumları kapanır.
- **Servisler:** tüm servisler; durum (Deneme / Aktif / Süresi doldu / Askıda), paket ve dönem, bitiş tarihi, aktif kullanıcı, kullanım (müşteri, son 30 gün iş emri), son etkinlik. Özet: toplam servis, aylık gelir (aktif abonelerin dönem fiyatının aylığa düşen payı, KDV hariç; dönemlere göre dağılım), denemesi bitmek üzere olanlar, son 30 günde kullananlar.
- **Servis detayı:** paket (Deneme / Tam Paket), dönem, servise özel anlaşılan fiyat (boşsa liste fiyatı), bitiş tarihi; **"Ödeme alındı"** düğmesi Tam Paket'e geçirip seçili dönemi ekler (denemeden ya da süresi bitmişken bugünden başlar, aktif abonelikte bitişin üstüne eklenir); +30 gün ve +1 dönem uzatma; yöneticiye özel not; askıya alma ve askıyı kaldırma; kullanıcı listesi, son girişler.
- **Fiyatlandırma:** dönem fiyatları (aylık / yıllık / 2 yıllık), her dönem için satışta açık/kapalı, kampanya fiyatı, öne çıkan dönem; kampanya etiketi ve bitiş tarihi; deneme süresi (yeni kayıtlar için); destek telefon/e-posta. Tasarruf oranı aylık fiyata göre kendiliğinden hesaplanır. Tanıtım sayfasındaki fiyatlar ve "… gün ücretsiz" yazıları buradan gelir (`GET /api/pricing`, herkese açık). Değişiklikler işlem kaydına yazılır.
- **İki adımlı doğrulama:** üst menü › Hesabım'dan açılır (isteğe bağlı; TOTP ve 8 tek kullanımlık kurtarma kodu). Açma ve kapatma yönetici şifresi ister; açılınca diğer oturumlar kapanır. Telefon ve kodlar kaybolursa sunucuda: `npm run admin -- eposta@alanadi.com --iki-adim-sifirla` (şifre değişmez). Şifre yenileme komutu iki adımlı doğrulamayı kapatmaz. TOTP anahtarı veritabanında ve yedeklerde şifresiz durur.
- **Yönetici şifresi:** üst menüdeki "Hesabım" ile değiştirilir (en az 12 karakter); diğer cihazlardaki yönetici oturumları kapanır.
- **Kullanıcı şifresi sıfırlama:** servis detayındaki kullanıcı listesinde anahtar simgesi. Şifre üretilir ya da elle yazılır, bir kez gösterilir; kullanıcının açık oturumları kapanır ve işlem servisin geçmişine yazılır.
- **Servis silme:** servis detayının en altında. Servisin tüm kullanıcıları ve kayıtları kalıcı olarak silinir (`shop_id` sütunu olan her tablo). Onay için servis adının birebir yazılması ve yöneticinin kendi şifresi gerekir. Silme platform işlem kaydında kalır. Yalnızca erişimi kesmek için askıya alma yeterlidir.
- **Gizlilik:** yönetici servislerin müşteri, araç ve iş kayıtlarını göremez; yalnızca sayıları, hesapları ve giriş hareketlerini görür.
- **Kayıt:** her yönetici işlemi "İşlem kaydı"na ve ilgili servisin kendi işlem geçmişine ("OtoTakip Yönetimi" adıyla) yazılır. Hatalı yönetici girişleri de kaydedilir (IP başına 15 dakikada 5 deneme).

- **Site:** tanıtım sayfasının tüm metinleri (giriş bölümü, rakamlar, sorunlar, özellik sekmeleri ve kartları, adımlar, fiyat bölümü metinleri, SSS, kapanış, alt bilgi), ikonlar, logo ve ana görsel; şirket ve iletişim bilgileri (unvan, adres, telefon, WhatsApp, e-posta, saatler, vergi/MERSİS/KEP), sosyal medya, SEO başlığı/açıklaması. Liste öğeleri eklenip silinip sıralanabilir; her bölüm ilk haline döndürülebilir. İlk değerler `src/siteContent.js`; içerik `platform_settings` (`site`), görseller `site_assets` tablosunda (PNG/JPEG/WebP, en fazla 2 MB, SVG kabul edilmez; kullanılmayan görseller 1 saat sonra kayıtta silinir). Şirket telefonu/e-postası servislere giden "bizimle iletişime geçin" uyarılarında da kullanılır.
- **Yasal metinler:** KVKK Aydınlatma Metni, Kullanım Koşulları (veri işleme hükümleri dahil), Gizlilik Politikası, Çerez Politikası, Mesafeli Satış Sözleşmesi. İlk taslaklar `src/legalDefaults.js`'te — **genel şablondur, yayına almadan önce hukukçuya kontrol ettirin**. Metinlerdeki `{unvan}`, `{adres}`, `{mersis}` gibi yer tutucular Site › Şirket bilgileriyle doldurulur; eksikler sayfada "[… girilmedi]" diye görünür. Metin her değiştiğinde sürüm artar. Herkese açık sayfa: `/yasal/<kvkk|kosullar|gizlilik|cerez|mesafeli>`; tanıtım sayfası alt bilgisinde bağlantıları var.
- **Kayıt onayı:** kayıt formunda Kullanım Koşulları + Mesafeli Satış Sözleşmesi onay kutusu zorunludur (KVKK metni için "okudum, biliyorum" bilgilendirmesi). Onay zamanı ve onaylanan sürümler `users.terms_accepted_at` / `terms_version` alanlarında ve servisin işlem geçmişinde saklanır.

Abonelik modeli (`src/plans.js`; fiyat listesi veritabanında `platform_settings` tablosunda, ilk değerler `DEFAULT_PRICING`):

- **Tek paket:** tüm modüller dahil, kullanıcı ya da modül başına ücret yok, kullanıcı sınırı yok. Dönemler: aylık, yıllık, 2 yıllık (KDV hariç).
- Yeni kayıt, Fiyatlandırma'daki **deneme süresiyle** (ilk değer 30 gün, kart istenmez) açılır.
- **Süresi dolan** servis salt okunurdur: kayıtlar görüntülenir, yeni kayıt/değişiklik 402 hatası alır. Panelde sarı uyarı çıkar. Deneme bitimine 7 gün kala mavi uyarı gösterilir. Uyarılarda Fiyatlandırma'daki destek iletişim bilgisi gösterilir.
- **Askıdaki** servis panele giremez; bilgilendirme ekranı ve yönetici nedeni gösterilir. Veriler silinmez.
- Liste fiyatı değişince mevcut abonelerin **anlaşılan fiyatı** değişmez; özel fiyatı olmayanların aylık gelir hesabı yeni liste fiyatıyla yapılır.

## Servise özel özellikler

Bir müşterinin istediği yeniliği diğerlerine yansıtmadan vermek için kullanılır. Kod herkeste aynıdır; özellik yalnızca açıldığı serviste çalışır.

1. `src/features.js` › `SHOP_FEATURES` içine anahtarı ekleyin (`label`, `desc`, `on: false`).
2. Sunucu ucunu koruyun: `router.use(needFeature('anahtar'))`; ortak bir ucun içindeyse `hasFeature(req.shop, 'anahtar')`. Yalnızca arayüzde gizlemek yeterli değildir.
3. Arayüzde: `const { feature } = useStore()` › `feature('anahtar') && …`
4. Yönetim › Servisler › servis › **Servise özel özellikler** bölümünden açın. Değişiklik platform kaydına ve servisin işlem geçmişine yazılır; sunucuda hemen geçerlidir, servis ekranı sayfa yenilenince güncellenir.
5. Herkese açmak için `on: true` yapın.

Kurallar: yeni sütunlar boş bırakılabilir olmalı; kapalı serviste eski davranış değişmemeli. Özellik kapatılınca verisi silinmez. Hata ve güvenlik düzeltmeleri anahtara bağlanmaz. Müşteri portalında `req.shop` yoktur; oturumdaki servis kimliğiyle `hasFeature` kullanın.

## API özeti

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| POST | `/api/auth/register` · `/login` · `/logout` | Kayıt, giriş, çıkış |
| GET | `/api/auth/me` | Oturumdaki kullanıcı |
| POST | `/api/auth/password` | Kendi şifresini değiştirme |
| POST | `/api/auth/login/2fa` | İkinci adım (bilet + uygulama/kurtarma kodu) |
| POST | `/api/admin/login/2fa` · `/api/admin/2fa/setup` · `/enable` · `/disable` | Yöneticide iki adımlı doğrulama |
| PUT | `/api/admin/shops/:id/features/:key` | Servise özel özelliği aç / kapat |
| GET/POST | `/api/admin/backups` · `/backups/:name/download` | Yedek listesi, alma ve indirme |
| POST | `/api/auth/2fa/setup` · `/enable` · `/disable` | İki adımlı doğrulama kurulumu |
| PUT | `/api/config/:anahtar` | Ayar kaydet: `muhasebe`, `durumlar`, `sablonlar`, `tutanak`, `ik` (yönetici) |
| POST/PATCH/DELETE | `/api/services[/:id]` | Hizmet kataloğu (yönetici) |
| GET/POST | `/api/messages` | Mesaj geçmişi (okuma: yönetici, danışman) / gönderim kaydı |
| GET/PUT | `/api/staff/attendance` | Puantaj (yönetici) |
| POST/PATCH/DELETE | `/api/suppliers[/:id]` | Tedarikçiler (stok yetkisi) |
| POST/PATCH | `/api/purchase-orders[/:id]` | Parça siparişi oluştur / düzenle |
| POST | `/api/purchase-orders/:id/receive` · `/pay` · `/cancel` | Teslim al (tamamı ya da `items: {kalemId: adet}`) / ödeme (`amount`, `method`) / iptal |
| POST/PATCH/DELETE | `/api/quotes[/:id]` | Teklifler |
| POST | `/api/quotes/:id/convert` | Teklifi iş emrine çevir |
| POST | `/api/work-orders/:id/charge` | İş emrini cariye işle (veresiye) |
| POST/DELETE | `/api/cari/moves[/:id]` | Cari hareket — müşteri: `tahsilat` / `borc`; tedarikçi: `odeme` / `borc`; tahsilat ve ödemede `method` (nakit/kart/havale). Silme yalnızca elle girilen hareket. |
| POST | `/api/portal/:anahtar/quotes/:id/decision` | Müşterinin teklif kararı (oturumsuz) |
| GET | `/api/customers/:id/export` | KVKK veri dışa aktarma |
| POST | `/api/customers/:id/anonymize` | KVKK anonimleştirme (yönetici) |
| GET/POST | `/api/staff` | Personel listesi / ekleme (yönetici) |
| PATCH | `/api/staff/:id` | Ad, e-posta, rol, aktiflik, şifre (yönetici) |
| GET | `/api/data` | Servisin tüm verisi (servis bilgileri `shop` alanında) |
| PATCH | `/api/shop` | Servis bilgilerini güncelle (yönetici) |
| POST/DELETE | `/api/shop/logo` | Logo yükle (ham görsel gövdesi) / kaldır (yönetici) |
| GET | `/api/shop/logo/:servisId` | Logo görseli (oturumsuz) |
| POST/PATCH/DELETE | `/api/{customers,vehicles,stock,appointments,cash}[/:id]` | CRUD |
| POST | `/api/work-orders` | İş emri aç |
| PATCH/DELETE | `/api/work-orders/:id` | Durum, usta ataması (`assignedTo`) / sil (parçalar stoğa iade) |
| POST/DELETE | `/api/work-orders/:id/items[/:itemId]` | Kalem ekle/sil (stok otomatik) |
| POST | `/api/work-orders/:id/collect` | Tahsil et (kasaya KDV dahil gelir) |
| GET | `/api/audit` | İşlem geçmişi; `userId`, `entity`, `action`, `from`, `to`, `q`, `before`, `limit` (yönetici) |
| GET | `/api/work-orders/:id/history` | Tek iş emrinin zaman çizelgesi |
| POST/DELETE | `/api/customers/:id/portal` | Portal bağlantısı oluştur-yenile / iptal et |
| GET | `/api/portal/:anahtar` | Müşteri portalı verisi (oturumsuz) |
| POST | `/api/portal/:anahtar/work-orders/:id/approve` | Müşteri onayı (oturumsuz) |
| POST | `/api/demo/reset` | Servis verisini silip örnek verileri yükler |

Değişiklik yapan istekler güncel verinin tamamını döndürür; küçük ve orta ölçekli bir servis için yeterlidir. Kayıt sayısı çok büyürse sayfalama ve kayıt bazlı yanıtlara geçilmelidir.
