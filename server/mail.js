// E-posta gönderimi. SMTP ayarları ortam değişkenlerinden okunur:
//   SMTP_HOST, SMTP_PORT (587), SMTP_USER, SMTP_PASS, SMTP_SECURE (465 için "true"), MAIL_FROM ("OtoTakip <bildirim@alanadi.com>")
//   APP_URL: e-postadaki bağlantıların adresi (ör. https://ototakip.com.tr). Geliştirmede http://localhost:5173
// SMTP_HOST yoksa e-posta gönderilmez; data/mail-outbox klasörüne .html olarak yazılır ve konsolda gösterilir.
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import nodemailer from 'nodemailer'

export const APP_URL = (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '')
const FROM = process.env.MAIL_FROM || 'OtoTakip <bildirim@ototakip.local>'
const OUTBOX = resolve(process.env.MAIL_OUTBOX || 'data/mail-outbox')

const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : null

export const mailMode = transport ? 'smtp' : 'outbox'
export const mailConfig = { host: process.env.SMTP_HOST || '', port: Number(process.env.SMTP_PORT) || 587, user: process.env.SMTP_USER || '', from: FROM, appUrl: APP_URL }
// SMTP sunucusuna bağlanıp giriş bilgilerini dener (e-posta göndermez)
export const verifySmtp = () => transport.verify()

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// Basit, e-posta istemcileriyle uyumlu şablon (tablo + satır içi stil)
function layout({ title, paragraphs, button, footer }) {
  const ps = paragraphs.map((p) => `<p style="margin:0 0 14px;line-height:1.55">${esc(p)}</p>`).join('')
  const btn = button
    ? `<p style="margin:22px 0"><a href="${esc(button.url)}" style="display:inline-block;background:#dc2626;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">${esc(button.label)}</a></p>
       <p style="margin:0 0 14px;font-size:12px;color:#71717a;line-height:1.5">Düğme çalışmazsa bu adresi tarayıcınıza yapıştırın:<br><span style="word-break:break-all">${esc(button.url)}</span></p>`
    : ''
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;padding:28px">
<tr><td>
<div style="font-size:20px;font-weight:800;margin-bottom:18px">Oto<span style="color:#dc2626">Takip</span></div>
<h1 style="font-size:18px;margin:0 0 14px">${esc(title)}</h1>
${ps}${btn}
<p style="margin:18px 0 0;font-size:12px;color:#71717a;line-height:1.5">${esc(footer || 'Bu e-postayı siz istemediyseniz dikkate almayın; hesabınızda bir değişiklik yapılmaz.')}</p>
</td></tr></table></td></tr></table></body></html>`
}

const toText = ({ title, paragraphs, button, footer }) =>
  [title, '', ...paragraphs, button ? `\n${button.label}: ${button.url}` : '', '', footer || ''].join('\n').trim()

// İçerik: { title, paragraphs[], button?: { label, url }, footer? }
export async function sendMail(to, subject, content) {
  const msg = { from: FROM, to, subject, text: toText(content), html: layout(content) }
  if (transport) {
    await transport.sendMail(msg)
    return
  }
  mkdirSync(OUTBOX, { recursive: true })
  const file = resolve(OUTBOX, `${new Date().toISOString().replace(/[:.]/g, '-')}-${String(to).replace(/[^a-z0-9@._-]/gi, '_')}.html`)
  writeFileSync(file, `<!-- Kime: ${esc(to)} | Konu: ${esc(subject)} -->\n${msg.html}`)
  console.log(`[e-posta] SMTP ayarlı değil; gönderilmedi, dosyaya yazıldı → ${to} · "${subject}"${content.button ? ` · ${content.button.url}` : ''}`)
}

// Gönderim hatası kullanıcının işlemini bozmasın (ör. kayıt başarılı, e-posta gidemedi)
export function sendMailSafe(...args) {
  return sendMail(...args).catch((e) => console.error('[e-posta] gönderilemedi:', e.message))
}
