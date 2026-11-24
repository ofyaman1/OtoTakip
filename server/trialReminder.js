// Deneme süresi bitmeden (3 gün kala) servis sahibine bir kez hatırlatma e-postası gönderir.
// Sunucu açılınca ve sonra 6 saatte bir çalışır. Süre uzatılırsa (yönetim) hatırlatma yeniden gönderilebilir.
import { all, run } from './db.js'
import { supportContact } from './site.js'
import { sendTrialReminderMail } from './accountMail.js'

const DAYS_BEFORE = 3

export function runTrialReminders() {
  const due = all(
    `SELECT b.shop_id, b.ends_at, o.shop_name, o.name, o.email
     FROM shop_billing b JOIN users o ON o.id = b.shop_id
     WHERE b.plan = 'deneme' AND b.suspended = 0 AND b.trial_reminded_at IS NULL AND o.active = 1
       AND b.ends_at >= date('now') AND b.ends_at <= date('now', '+${DAYS_BEFORE} days')`,
  )
  if (!due.length) return 0
  const support = supportContact()
  for (const s of due) {
    const daysLeft = Math.max(0, Math.round((Date.parse(s.ends_at) - Date.parse(new Date().toISOString().slice(0, 10))) / 864e5))
    run("UPDATE shop_billing SET trial_reminded_at = datetime('now') WHERE shop_id = ?", s.shop_id)
    sendTrialReminderMail({ name: s.name, email: s.email }, { shopName: s.shop_name, daysLeft, endsAt: s.ends_at, support })
  }
  console.log(`[deneme] ${due.length} servise deneme bitiş hatırlatması gönderildi`)
  return due.length
}

export function startTrialReminders() {
  const tick = () => { try { runTrialReminders() } catch (e) { console.error('[deneme] hatırlatma hatası:', e.message) } }
  setTimeout(tick, 10e3).unref()
  setInterval(tick, 6 * 3600e3).unref()
}
