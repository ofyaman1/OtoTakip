// Tanıtım sayfası içeriği: sunucudan bir kez alınır (sayfalar arasında paylaşılır); ulaşılamazsa varsayılanlar kullanılır.
import { useEffect, useState } from 'react'
import { SITE_DEFAULTS, mergeSite } from './siteContent'
import { DEFAULT_PRICING } from './plans'

const FALLBACK = { content: SITE_DEFAULTS, trialDays: DEFAULT_PRICING.trialDays }
let cache = null

export function useSite() {
  const [s, setS] = useState(cache?.value || FALLBACK)
  useEffect(() => {
    if (!cache) {
      cache = { promise: fetch('/api/site').then((r) => (r.ok ? r.json() : FALLBACK)).then((v) => ({ content: mergeSite(v.content), trialDays: v.trialDays })).catch(() => FALLBACK) }
      cache.promise.then((v) => { cache.value = v })
    }
    let live = true
    cache.promise.then((v) => live && setS(v))
    return () => { live = false }
  }, [])
  return s
}

// Yönetimde kaydettikten sonra tanıtım sayfası yeniden yüklensin
export const resetSiteCache = () => { cache = null }

export const assetUrl = (id) => (id ? `/api/site/asset/${id}` : '')
