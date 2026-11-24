// Platform yöneticisi oluşturur ya da şifresini sıfırlar. Sunucuda çalıştırılır:
//   npm run admin -- ornek@alanadi.com "Ad Soyad"
//   npm run admin -- ornek@alanadi.com --iki-adim-sifirla   (telefon ve kurtarma kodları kaybolduysa; şifre değişmez)
// Şifre rastgele üretilir ve yalnızca bir kez ekrana yazılır. Hesap varsa şifresi yenilenir, açık oturumları kapanır.
import { randomBytes } from 'node:crypto'
import { get, newId, run } from './db.js'
import { cleanEmail, hashPassword } from './auth.js'

const RESET = '--iki-adim-sifirla'
const [emailArg, ...nameParts] = process.argv.slice(2).filter((x) => x !== RESET)
let email
try {
  email = cleanEmail(emailArg)
} catch {
  console.error('Kullanım: npm run admin -- <e-posta> "<Ad Soyad>"')
  process.exit(1)
}
if (process.argv.includes(RESET)) {
  const r = run('UPDATE platform_admins SET totp_enabled = 0, totp_secret = NULL, recovery_codes = NULL, totp_last_step = NULL WHERE email = ?', email)
  if (!r.changes) {
    console.error(`Yönetici bulunamadı: ${email}`)
    process.exit(1)
  }
  run('DELETE FROM admin_sessions WHERE admin_id = (SELECT id FROM platform_admins WHERE email = ?)', email)
  run('INSERT INTO admin_log (at, action, summary) VALUES (?, ?, ?)', new Date().toISOString(), 'iki_adim', `İki adımlı doğrulama sunucudan sıfırlandı: ${email}`)
  console.log(`İki adımlı doğrulama kapatıldı, oturumlar kapatıldı: ${email}`)
  process.exit(0)
}
const name = nameParts.join(' ').trim() || 'Yönetici'
const password = randomBytes(12).toString('base64url')

const existing = get('SELECT id FROM platform_admins WHERE email = ?', email)
if (existing) {
  run('UPDATE platform_admins SET password_hash = ? WHERE id = ?', hashPassword(password), existing.id)
  run('DELETE FROM admin_sessions WHERE admin_id = ?', existing.id)
  console.log(`Yöneticinin şifresi yenilendi: ${email}`)
} else {
  run('INSERT INTO platform_admins (id, email, name, password_hash) VALUES (?, ?, ?, ?)', newId(), email, name, hashPassword(password))
  console.log(`Platform yöneticisi oluşturuldu: ${name} <${email}>`)
}
console.log(`Şifre (bir kez gösterilir, güvenli bir yere kaydedin): ${password}`)
console.log('Giriş adresi: /yonetim')
