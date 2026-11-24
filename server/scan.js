// Fotoğraftan araç bilgisi okuma: ruhsat (tescil belgesi) ve plaka.
// Görsel Claude'a (Anthropic API) gönderilir, alanlar yapılandırılmış JSON olarak geri alınır.
// Görsel sunucuda SAKLANMAZ; yalnızca istek süresince bellekte tutulur.
// Yapılandırma: sunucu ortamında ANTHROPIC_API_KEY (ya da `ant auth login` profili) tanımlı olmalıdır.
import express from 'express'
import Anthropic from '@anthropic-ai/sdk'
import { need } from './auth.js'
import { HttpError } from './errors.js'
import { needFeature } from './shopFeatures.js'
import { FUELS, matchBrand, matchModel } from '../src/vehicleCatalog.js'
import { normalizePlate } from '../src/utils.js'

export const scanRouter = express.Router()

const MODEL = 'claude-opus-5-5'
const MAX_IMAGE = 4 * 1024 * 1024 // tarayıcı küçültüp gönderir; bu üst sınırdır

let client = null
const getClient = () => (client ??= new Anthropic())

function sniff(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

// Dükkân başına saatte 60 okuma (maliyet ve kötüye kullanım sınırı)
const buckets = new Map()
function rateLimit(shop) {
  const now = Date.now()
  const b = buckets.get(shop)
  if (!b || b.reset < now) return buckets.set(shop, { count: 1, reset: now + 3600_000 })
  if (b.count >= 60) throw new HttpError(429, 'Bu saat için fotoğraf okuma sınırına ulaşıldı. Biraz sonra tekrar deneyin.')
  b.count++
}

const str = { type: 'string' }
const SCHEMAS = {
  ruhsat: {
    type: 'object',
    additionalProperties: false,
    required: ['isRegistration', 'plate', 'brand', 'type', 'commercialName', 'year', 'color', 'vin', 'engineNo', 'fuel', 'ownerName'],
    properties: {
      isRegistration: { type: 'boolean', description: 'Görsel bir Türk araç tescil belgesi (ruhsat) ise true' },
      plate: { ...str, description: '(A) Plaka, ör. "34 ABC 123"' },
      brand: { ...str, description: '(D.1) Markası' },
      type: { ...str, description: '(D.2) Tipi' },
      commercialName: { ...str, description: '(D.3) Ticari adı' },
      year: { ...str, description: 'Model yılı, 4 hane' },
      color: { ...str, description: '(R) Rengi' },
      vin: { ...str, description: '(E) Şasi no, 17 karakter' },
      engineNo: { ...str, description: '(P.5) Motor no' },
      fuel: { ...str, description: '(P.3) Yakıt cinsi' },
      ownerName: { ...str, description: '(C.1.1/C.1.2) Sahibinin adı soyadı veya ticari unvanı' },
    },
  },
  plaka: {
    type: 'object',
    additionalProperties: false,
    required: ['found', 'plate'],
    properties: {
      found: { type: 'boolean', description: 'Görselde okunabilir bir Türkiye plakası varsa true' },
      plate: { ...str, description: 'Plaka, boşluklarla: "34 ABC 123"' },
    },
  },
}

const PROMPTS = {
  ruhsat:
    'Bu fotoğraf bir Türk araç tescil belgesi (ruhsat) olmalı. Belgedeki alanları olduğu gibi oku ve şemaya yaz. ' +
    'Okuyamadığın ya da belgede olmayan alanları boş metin ("") bırak; tahmin etme, uydurma. ' +
    'Şasi no ve motor no karakterlerini dikkatle aktar (O ile 0, I ile 1 karışmasın). ' +
    'Belge ruhsat değilse isRegistration=false yap ve diğer alanları boş bırak.',
  plaka:
    'Bu fotoğrafta bir aracın Türkiye plakası olmalı. Plakayı oku ve "34 ABC 123" biçiminde yaz (il kodu, harfler, rakamlar arasında birer boşluk). ' +
    'Okunabilir plaka yoksa found=false ve plate="" yap; tahmin etme.',
}

const title = (s) => String(s ?? '').trim().toLocaleLowerCase('tr').replace(/(^|[\s\-/(])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('tr'))

function mapFuel(s) {
  const f = String(s ?? '').toLocaleUpperCase('tr')
  if (!f) return ''
  if (f.includes('ELEKTR') && (f.includes('BENZ') || f.includes('HİBR') || f.includes('HIBR'))) return 'Hibrit'
  if (f.includes('HİBR') || f.includes('HIBR')) return 'Hibrit'
  if (f.includes('ELEKTR')) return 'Elektrik'
  if (f.includes('LPG')) return f.includes('BENZ') ? 'Benzin + LPG' : 'LPG'
  if (f.includes('DİZ') || f.includes('DIZ') || f.includes('MAZOT')) return 'Dizel'
  if (f.includes('BENZ')) return 'Benzin'
  return FUELS.find((x) => x.toLocaleUpperCase('tr') === f) || ''
}

const cleanPlate = (p) => {
  const s = normalizePlate(String(p ?? '').replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü ]/g, ' '))
  return /^\d{2}\s?[A-ZÇĞİÖŞÜ]{1,3}\s?\d{2,5}$/.test(s) ? s : ''
}

// Ruhsattan gelen ham alanları formdaki alanlara çevirir (marka/model katalogla eşleştirilir)
function toVehicle(r) {
  const brand = matchBrand(r.brand) || title(r.brand)
  let { model, variant } = matchModel(brand, r.commercialName)
  if (!model) ({ model, variant } = matchModel(brand, r.type))
  if (!model) { model = title(r.commercialName || r.type); variant = '' }
  const y = Number(String(r.year).replace(/\D/g, '').slice(0, 4))
  const vin = String(r.vin ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return {
    plate: cleanPlate(r.plate),
    brand,
    model,
    variant: variant ? title(variant) : '',
    year: y >= 1950 && y <= new Date().getFullYear() + 1 ? y : '',
    color: title(r.color),
    vin: vin.length === 17 ? vin : vin.slice(0, 17),
    engineNo: String(r.engineNo ?? '').toUpperCase().replace(/\s+/g, '').slice(0, 30),
    fuel: mapFuel(r.fuel),
  }
}

async function readImage(kind, buf, mime) {
  let res
  try {
    res = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMAS[kind] } },
      // Güvenlik filtresi isteği reddederse sunucu tarafında başka modelle yeniden dener
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mime, data: buf.toString('base64') } },
          { type: 'text', text: PROMPTS[kind] },
        ],
      }],
    })
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      throw new HttpError(503, 'Fotoğraftan okuma için sunucudaki Anthropic API anahtarı geçersiz.')
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'Okuma servisi şu an yoğun. Birkaç saniye sonra tekrar deneyin.')
    if (e instanceof Anthropic.BadRequestError) throw new HttpError(422, 'Fotoğraf okunamadı. Daha net bir fotoğraf deneyin.')
    if (e instanceof Anthropic.APIError || e instanceof Anthropic.APIConnectionError) {
      console.error('scan:', e.status ?? '', e.message)
      throw new HttpError(502, 'Okuma servisine ulaşılamadı. Biraz sonra tekrar deneyin.')
    }
    // Kimlik bilgisi hiç tanımlı değilse SDK istemciyi kurarken/çağırırken hata verir
    if (/api.?key|auth/i.test(String(e?.message))) throw new HttpError(503, 'Fotoğraftan okuma bu sunucuda etkin değil (ANTHROPIC_API_KEY tanımlı değil).')
    throw e
  }
  if (res.stop_reason === 'refusal') throw new HttpError(422, 'Bu fotoğraf okunamadı. Başka bir fotoğraf deneyin.')
  if (res.stop_reason === 'max_tokens') throw new HttpError(502, 'Okuma yarıda kaldı. Tekrar deneyin.')
  const text = res.content.find((b) => b.type === 'text')?.text
  try {
    return JSON.parse(text)
  } catch {
    throw new HttpError(502, 'Okuma sonucu anlaşılamadı. Tekrar deneyin.')
  }
}

// Özellik serviste kapalıyken fotoğraf alınmaz ve Anthropic'e istek gitmez (ücret oluşmaz)
scanRouter.use(needFeature('scan'))

scanRouter.post('/:kind', need('musteri.yaz'), express.raw({ type: () => true, limit: MAX_IMAGE }), async (req, res) => {
  const kind = req.params.kind
  if (!SCHEMAS[kind]) throw new HttpError(404, 'Bulunamadı.')
  const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
  if (!buf.length) throw new HttpError(400, 'Fotoğraf boş.')
  const mime = sniff(buf)
  if (!mime) throw new HttpError(415, 'Fotoğraf JPEG, PNG veya WebP olmalıdır.')
  rateLimit(req.shop)

  const r = await readImage(kind, buf, mime)
  if (kind === 'plaka') {
    const plate = r.found ? cleanPlate(r.plate) : ''
    if (!plate) throw new HttpError(422, 'Fotoğrafta okunabilir bir plaka bulunamadı.')
    return res.json({ vehicle: { plate } })
  }
  if (!r.isRegistration) throw new HttpError(422, 'Bu fotoğraf bir ruhsat gibi görünmüyor. Ruhsatın ön yüzünü çekin.')
  res.json({ vehicle: toVehicle(r), ownerName: title(r.ownerName) })
})
