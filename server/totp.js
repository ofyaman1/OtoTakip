// Zamana dayalı tek kullanımlık şifre (TOTP, RFC 6238): Google Authenticator, Microsoft Authenticator vb. ile uyumlu.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32Encode(buf) {
  let bits = 0, value = 0, out = ''
  for (const byte of buf) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

export function base32Decode(str) {
  const s = str.replace(/=+$/, '').replace(/\s/g, '').toUpperCase()
  let bits = 0, value = 0
  const out = []
  for (const ch of s) {
    const i = B32.indexOf(ch)
    if (i < 0) throw new Error('Geçersiz base32')
    value = (value << 5) | i
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

export const newSecret = () => base32Encode(randomBytes(20)) // 160 bit

export function hotp(secretB32, counter, digits = 6) {
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64BE(BigInt(counter))
  const h = createHmac('sha1', base32Decode(secretB32)).update(buf).digest()
  const o = h[h.length - 1] & 15
  const code = ((h.readUInt32BE(o) & 0x7fffffff) % 10 ** digits).toString()
  return code.padStart(digits, '0')
}

export const STEP = 30
export const currentStep = (now = Date.now()) => Math.floor(now / 1000 / STEP)

/**
 * Kodu doğrular; saat kaymasına karşı ±1 adım (±30 sn) tolerans.
 * Eşleşen adımı döndürür (tekrar kullanımı önlemek için saklanır), eşleşmezse null.
 */
export function verifyTotp(secretB32, code, lastStep = null, now = Date.now()) {
  const c = String(code || '').replace(/\s/g, '')
  if (!/^\d{6}$/.test(c)) return null
  const step = currentStep(now)
  for (const s of [step - 1, step, step + 1]) {
    if (lastStep != null && s <= lastStep) continue
    const expected = Buffer.from(hotp(secretB32, s))
    if (timingSafeEqual(expected, Buffer.from(c))) return s
  }
  return null
}

export function otpauthUrl({ secret, account, issuer }) {
  const label = encodeURIComponent(`${issuer}:${account}`)
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP}`
}

// Kurtarma kodları: xxxx-xxxx biçiminde, karışabilecek karakterler (0/O, 1/I) yok
const RC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function newRecoveryCodes(n = 8) {
  return Array.from({ length: n }, () => {
    const b = randomBytes(8)
    const s = [...b].map((x) => RC[x % RC.length]).join('')
    return `${s.slice(0, 4)}-${s.slice(4)}`
  })
}
export const normRecovery = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
