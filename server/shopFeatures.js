// Servise özel özellikler: varsayılan src/features.js'ten gelir, servis için farklıysa shop_features'ta saklanır.
import { all, run } from './db.js'
import { SHOP_FEATURES } from '../src/features.js'

// { anahtar: true/false } — tanımlı bütün özellikler
export function featuresOf(shopId) {
  const saved = Object.fromEntries(all('SELECT key, enabled FROM shop_features WHERE shop_id = ?', shopId).map((r) => [r.key, !!r.enabled]))
  return Object.fromEntries(Object.entries(SHOP_FEATURES).map(([k, f]) => [k, saved[k] ?? f.on]))
}

export function hasFeature(shopId, key) {
  if (!Object.hasOwn(SHOP_FEATURES, key)) throw new Error(`Tanımsız özellik anahtarı: ${key}`)
  return featuresOf(shopId)[key]
}

// Özellik kapalıysa isteği durdurur. requireUser'dan sonra kullanılır.
export function needFeature(key) {
  if (!Object.hasOwn(SHOP_FEATURES, key)) throw new Error(`Tanımsız özellik anahtarı: ${key}`)
  return (req, res, next) => {
    if (hasFeature(req.shop, key)) return next()
    res.status(403).json({ error: `"${SHOP_FEATURES[key].label}" servisinizde kullanıma açık değil.`, code: 'feature' })
  }
}

// Varsayılanla aynı değer saklanmaz; böylece özellik herkese açıldığında servis de onu izler
export function setFeature(shopId, key, enabled) {
  if (enabled === SHOP_FEATURES[key].on) run('DELETE FROM shop_features WHERE shop_id = ? AND key = ?', shopId, key)
  else run('INSERT INTO shop_features (shop_id, key, enabled) VALUES (?, ?, ?) ON CONFLICT (shop_id, key) DO UPDATE SET enabled = excluded.enabled', shopId, key, enabled ? 1 : 0)
}
