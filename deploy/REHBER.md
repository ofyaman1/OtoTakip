# Yayına alma rehberi

## 1. Almanız gerekenler

- **Alan adı** (ör. `alanadiniz.com`).
- **VPS:** Ubuntu 24.04, en az 2 GB bellek, 25 GB disk, root erişimi, sabit IP. Paylaşımlı hosting olmaz. Müşteri verisi tutulacağı için sunucunun bulunduğu ülkeyi avukatınıza sorun (KVKK yurt dışı aktarım).

## 2. Alan adını sunucuya yönlendirin

Alan adı panelinde (DNS) iki kayıt:

| Tür | Ad | Değer |
|---|---|---|
| A | `@` | sunucunun IP adresi |
| A | `www` | sunucunun IP adresi |

Eski A/AAAA kayıtları varsa silin. E-posta (MX, TXT) kayıtlarına dokunmayın. Yayılması birkaç saat sürebilir.

## 3. Sunucuya bağlanın

MobaXterm › Session › SSH › sunucu IP'si, kullanıcı `root`. Soldaki dosya bölümünden bu projedeki **`deploy`** klasörünü `/root` içine sürükleyin.

## 4. Kurun

Kendi alan adınızı yazın:

```bash
bash /root/deploy/kur.sh alanadiniz.com git@github.com:ofyaman1/OtoTakip.git
```

İlk seferde bir **anahtar** gösterip durur. GitHub'da depo › **Settings › Deploy keys › Add deploy key** ile ekleyin; **Allow write access** işaretlenmesin. Sonra aynı komutu yeniden çalıştırın. Kurulum bitince `https://alanadiniz.com` açılır.

## 5. Yönetim hesabı

```bash
ototakip yonetici eposta@adresiniz.com "Ad Soyad"
```

Şifre bir kez gösterilir. `https://alanadiniz.com/yonetim` adresinden girin, **Hesabım** bölümünden şifrenizi değiştirin ve iki adımlı doğrulamayı açın.

## 6. E-posta

```bash
nano /etc/ototakip/env
```

SMTP satırlarının başındaki `#` işaretlerini kaldırıp doldurun (Ctrl+O, Enter, Ctrl+X). Şifreyi kimseyle paylaşmayın. Sonra:

```bash
ototakip yeniden-baslat
ototakip mail-dene sizin@adresiniz.com
```

## 7. Bilgisayardaki verileri taşımak (isteğe bağlı)

Boş başlamak istiyorsanız atlayın. Bilgisayardaki panelde **Yönetim › Yedekler › Şimdi yedek al › İndir**; dosyayı MobaXterm ile `/root` içine yükleyin:

```bash
ototakip geri /root/DOSYA-ADI.db
rm /root/DOSYA-ADI.db
```

Yönetici hesapları da yedekten gelir: bilgisayardaki yönetici şifreniz geçerli olur. Taşımadan sonra bilgisayardaki kopyayı müşteri kaydı için kullanmayın; iki kopya birleşmez.

## 8. Yayından önce kontrol

- [ ] `https://` ile açılıyor; `http://` ve `www` adresleri buna yönleniyor
- [ ] Deneme kaydı açılıyor, doğrulama e-postası geliyor
- [ ] Şifremi unuttum e-postası geliyor, bağlantısı doğru adrese gidiyor
- [ ] İş emri, tahsilat, yazdırma ve müşteri portalı bağlantısı çalışıyor
- [ ] Yönetim › Yedekler güncel; bir yedek indirilip başka yerde saklandı
- [ ] Yönetim › Site: şirket, telefon, e-posta dolu
- [ ] Yasal metinleri avukat onayladı
- [ ] Yönetimde iki adımlı doğrulama açık
- [ ] Deneme servisleri silindi

## Güncelleme

Kod GitHub'a gönderildikten sonra sunucuda:

```bash
ototakip guncelle
```

Yeni sürüm ayrı klasörde derlenir ve testlerden geçer; bu sırada site açıktır. Test geçmezse yayındaki sürüm değişmez. Geçerse veritabanı yedeklenir, kısa bir yeniden başlatmayla yeni sürüme geçilir. Açılmazsa eski sürüme kendiliğinden dönülür. Eski bir sürüme elle dönmek: `ototakip guncelle SÜRÜM` (sürüm numaraları GitHub'daki kayıt listesinde; yalnızca bu kurulumla yayınlanmış sürümlere dönülebilir). Bu, veritabanını geri almaz.

`deploy` klasörü değiştiyse güncelleme bunu sunucuya uygulamaz; klasörü yeniden yükleyip `kur.sh` komutunu çalıştırın.

## Günlük kullanım

`ototakip` yazınca bütün komutlar listelenir. Ayarlar `/etc/ototakip/env`, veritabanı `/var/lib/ototakip/ototakip.db`, yedekler `/var/lib/ototakip/yedek`.

**Yedekler aynı sunucudadır.** Sunucu kaybolursa onlar da gider: haftada bir yönetim panelinden indirin ve VPS firmasının anlık yedeğini (snapshot) açın. İndirilen dosya şifresizdir; güvenli yerde saklayın.

## Sorun olursa

| Belirti | Bakılacak yer |
|---|---|
| Site hiç açılmıyor | `ototakip durum`, `ototakip kayit` |
| Sertifika hatası | DNS kaydı doğru IP'yi gösteriyor mu; `journalctl -u caddy -n 50` |
| E-posta gitmiyor | `ototakip mail-dene …`; 465 kapalıysa `SMTP_PORT=587`, `SMTP_SECURE=false` |
| Giriş yapılıyor ama oturum açılmıyor | adres `https://` olmalı |
| Kurulum yarıda kaldı | hatayı giderip aynı komutu yeniden çalıştırın |
