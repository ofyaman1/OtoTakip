// E-posta ayarlarını dener: npm run mail:test -- alici@ornek.com
// Önce SMTP bağlantısını ve giriş bilgilerini kontrol eder, sonra bir deneme e-postası gönderir.
import { mailConfig, mailMode, sendMail, verifySmtp } from './mail.js'

const to = process.argv[2]
if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
  console.error('Kullanım: npm run mail:test -- alici@ornek.com')
  process.exit(1)
}

console.log('Ayarlar:')
console.log(`  SMTP sunucusu : ${mailConfig.host || '(tanımlı değil)'}:${mailConfig.port}`)
console.log(`  SMTP kullanıcı: ${mailConfig.user || '(tanımlı değil)'}`)
console.log(`  Gönderen      : ${mailConfig.from}`)
console.log(`  Site adresi   : ${mailConfig.appUrl}`)

if (mailMode !== 'smtp') {
  console.log('\nSMTP_HOST tanımlı değil: e-posta gönderilmeyecek, data/mail-outbox klasörüne yazılacak.')
  console.log('.env dosyasını oluşturup SMTP bilgilerini girin (.env.example dosyasına bakın).')
}

try {
  if (mailMode === 'smtp') {
    process.stdout.write('\nSMTP bağlantısı deneniyor… ')
    await verifySmtp()
    console.log('tamam, giriş bilgileri doğru.')
  }
  await sendMail(to, 'OtoTakip deneme e-postası', {
    title: 'E-posta ayarları çalışıyor',
    paragraphs: ['Bu e-postayı görüyorsanız OtoTakip e-posta gönderimi doğru kurulmuş demektir.', `Gönderim zamanı: ${new Date().toLocaleString('tr-TR')}`],
    button: { label: 'Siteyi aç', url: mailConfig.appUrl },
    footer: 'Bu bir deneme e-postasıdır.',
  })
  console.log(mailMode === 'smtp' ? `Deneme e-postası ${to} adresine gönderildi. Gelen kutusunu (ve istenmeyen klasörünü) kontrol edin.` : 'Deneme e-postası dosyaya yazıldı.')
} catch (e) {
  console.error(`\nBAŞARISIZ: ${e.message}`)
  const m = `${e.code || ''} ${e.responseCode || ''} ${e.message}`
  // İpuçları Hostinger Email'e göre; diğer sağlayıcılarda da benzer
  if (/EAUTH|535|Invalid login|authentication/i.test(m)) console.error('→ Kullanıcı adı ya da şifre hatalı. SMTP_USER e-posta adresinin tamamı (ör. bildirim@alanadiniz.com), SMTP_PASS o e-posta hesabının şifresi olmalı (hPanel giriş şifreniz değil). Şifreyi hPanel › E-postalar bölümünden sıfırlayabilirsiniz.')
  else if (/ENOTFOUND|EDNS/i.test(m)) console.error('→ SMTP sunucu adı bulunamadı. Hostinger için SMTP_HOST=smtp.hostinger.com olmalı.')
  else if (/wrong version number|ssl|tls/i.test(m)) console.error('→ Port ile şifreleme ayarı uyuşmuyor. 465 için SMTP_SECURE=true, 587 için SMTP_SECURE=false olmalı.')
  else if (/ETIMEDOUT|ECONNREFUSED|ESOCKET|ECONNECTION/i.test(m)) console.error('→ Sunucuya bağlanılamadı. Ağınız 465 portunu engelliyor olabilir; SMTP_PORT=587 ve SMTP_SECURE=false deneyin.')
  else if (/sender|from|not valid|unauthori[sz]ed|553|550/i.test(m)) console.error('→ Gönderen adresi reddedildi. MAIL_FROM içindeki adres, SMTP_USER ile aynı e-posta hesabı olmalı.')
  process.exit(1)
}
