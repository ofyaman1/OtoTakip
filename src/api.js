// Sunucu API'si için ince bir fetch sarmalayıcısı. Hata durumunda sunucunun mesajını fırlatır.
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  let json = null
  try {
    json = await res.json()
  } catch {
    /* gövde yok */
  }
  if (!res.ok) {
    const err = new Error(json?.error || `Sunucuya ulaşılamadı (${res.status}).`)
    err.status = res.status
    err.code = json?.code // ör. abonelik: 'suspended' | 'expired'
    throw err
  }
  return json
}
