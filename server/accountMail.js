// Hesap e-postaları: doğrulama, şifre sıfırlama, bilgilendirmeler. Bağlantılar tek kullanımlık ve sürelidir.
import { createHash, randomBytes } from 'node:crypto'
import { get, run } from './db.js'
import { APP_URL, sendMailSafe } from './mail.js'

const sha = (s) => createHash('sha256').update(s).digest('hex')
const TTL = { reset: 60 * 60e3, verify: 24 * 60 * 60e3 } // 1 saat, 24 saat

function newToken(user, kind) {
  const token = randomBytes(32).toString('base64url')
  // Aynı türden önceki bağlantılar geçersiz olur (yalnızca en son gönderilen çalışır)
  run('DELETE FROM auth_tokens WHERE user_id = ? AND kind = ?', user.id, kind)
  run('DELETE FROM auth_tokens WHERE expires_at < ?', Date.now() - 7 * 864e5)
  run('INSERT INTO auth_tokens (token_hash, user_id, kind, email, expires_at) VALUES (?,?,?,?,?)', sha(token), user.id, kind, user.email, Date.now() + TTL[kind])
  return token
}

// Geçerli bağlantıyı bulur (kullanılmamış, süresi dolmamış, adres değişmemiş). Bulamazsa null.
export function findToken(token, kind) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null
  const t = get(
    `SELECT t.*, u.email AS current_email, u.active, u.name FROM auth_tokens t JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = ? AND t.kind = ? AND t.used_at IS NULL AND t.expires_at > ?`,
    sha(token), kind, Date.now(),
  )
  if (!t || t.email !== t.current_email || !t.active) return null
  return t
}

export const useToken = (t) => run('UPDATE auth_tokens SET used_at = ? WHERE token_hash = ?', Date.now(), t.token_hash)

export function sendVerifyMail(user, { welcome = false, shopName = '' } = {}) {
  const url = `${APP_URL}/dogrula?t=${newToken(user, 'verify')}`
  return sendMailSafe(user.email, welcome ? 'OtoTakip\'e hoş geldiniz — e-postanızı doğrulayın' : 'E-posta adresinizi doğrulayın', {
    title: welcome ? `Hoş geldiniz, ${user.name}` : 'E-posta adresinizi doğrulayın',
    paragraphs: [
      welcome ? `${shopName ? `${shopName} için ` : ''}OtoTakip hesabınız oluşturuldu.` : `${user.name}, OtoTakip hesabınızdaki e-posta adresini doğrulamanız gerekiyor.`,
      'Adresinizi doğrulamak için aşağıdaki düğmeye tıklayın. Doğrulanmış adres, şifrenizi unuttuğunuzda hesabınıza yeniden ulaşmanızı sağlar.',
      'Bağlantı 24 saat geçerlidir.',
    ],
    button: { label: 'E-postamı doğrula', url },
  })
}

export function sendResetMail(user) {
  const url = `${APP_URL}/sifre-sifirla?t=${newToken(user, 'reset')}`
  return sendMailSafe(user.email, 'Şifre sıfırlama bağlantınız', {
    title: 'Şifrenizi sıfırlayın',
    paragraphs: [
      `${user.name}, OtoTakip hesabınız için şifre sıfırlama istendi.`,
      'Yeni şifre belirlemek için aşağıdaki düğmeye tıklayın. Bağlantı 1 saat geçerlidir ve yalnızca bir kez kullanılabilir.',
    ],
    button: { label: 'Yeni şifre belirle', url },
    footer: 'Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın; şifreniz değişmez.',
  })
}

export function sendPasswordChangedMail(user, byAdmin = false) {
  return sendMailSafe(user.email, 'Şifreniz değiştirildi', {
    title: 'Şifreniz değiştirildi',
    paragraphs: [
      byAdmin
        ? `${user.name}, OtoTakip hesabınızın şifresi destek ekibi tarafından sıfırlandı. Yeni şifreniz size ayrıca iletilecektir.`
        : `${user.name}, OtoTakip hesabınızın şifresi az önce değiştirildi.`,
      'Tüm cihazlardaki açık oturumlarınız kapatıldı.',
      'Bu işlemi siz yapmadıysanız hemen servis yöneticinizle ya da bizimle iletişime geçin.',
    ],
    button: { label: 'Giriş yap', url: `${APP_URL}/giris` },
    footer: 'Bu e-posta hesabınızın güvenliği için otomatik gönderilmiştir.',
  })
}

export function sendTrialReminderMail(owner, { shopName, daysLeft, endsAt, support }) {
  const contact = [support?.phone, support?.email].filter(Boolean).join(' · ')
  return sendMailSafe(owner.email, `Deneme sürenizin bitmesine ${daysLeft} gün kaldı`, {
    title: `Deneme sürenizin bitmesine ${daysLeft} gün kaldı`,
    paragraphs: [
      `${owner.name}, ${shopName} için OtoTakip deneme süreniz ${new Date(endsAt + 'T00:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })} tarihinde bitiyor.`,
      'Süre bitince kayıtlarınız silinmez ama yalnızca görüntülenebilir; yeni kayıt ve değişiklik yapılamaz.',
      contact ? `Kesintisiz devam etmek için bizimle iletişime geçin: ${contact}` : 'Kesintisiz devam etmek için bizimle iletişime geçin.',
    ],
    button: { label: 'Paneli aç', url: `${APP_URL}/panel` },
    footer: 'Bu e-postayı OtoTakip deneme hesabınız olduğu için aldınız.',
  })
}
