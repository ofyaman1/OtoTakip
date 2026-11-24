import { Logo } from './ui'
import { Wrench } from 'lucide-react'
import { assetUrl, useSite } from '../useSite'

// Tanıtım sayfası ve herkese açık sayfalardaki logo: yönetimden yüklenen logo varsa o, yoksa varsayılan
export default function SiteLogo({ className = '' }) {
  const { content } = useSite()
  const { logo, name } = content.brand
  if (logo) return <img src={assetUrl(logo)} alt={name || 'Logo'} className={`h-9 w-auto max-w-[180px] object-contain ${className}`} />
  if (!name || name === 'OtoTakip') return <Logo className={className} />
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${className}`}>
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-red-500 to-red-700 shadow-lg shadow-red-900/40"><Wrench size={17} className="text-white" /></span>
      <span className="text-lg">{name}</span>
    </span>
  )
}
