import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import { StoreProvider, useStore } from './store'
import Landing from './landing/Landing'
import Login from './Login'
import Portal from './Portal'
import { ResetPassword, VerifyEmail } from './AccountLink'
import PanelLayout from './panel/PanelLayout'
import Dashboard from './panel/Dashboard'
import Appointments from './panel/Appointments'
import WorkOrders from './panel/WorkOrders'
import Kanban from './panel/Kanban'
import Customers from './panel/Customers'
import Stock from './panel/Stock'
import Cash from './panel/Cash'
import Vehicles from './panel/Vehicles'
import SettingsLayout from './panel/settings/SettingsLayout'

// Az kullanılan sayfalar ilk açıldıklarında yüklenir (ana paket küçük kalsın)
const Staff = lazy(() => import('./panel/Staff'))
const AuditLog = lazy(() => import('./panel/AuditLog'))
const Messages = lazy(() => import('./panel/Messages'))
const Settings = lazy(() => import('./panel/Settings'))
const Accounting = lazy(() => import('./panel/settings/Accounting'))
const Statuses = lazy(() => import('./panel/settings/Statuses'))
const Templates = lazy(() => import('./panel/settings/Templates'))
const Services = lazy(() => import('./panel/settings/Services'))
const IntakeSettings = lazy(() => import('./panel/settings/IntakeSettings'))
const HrSettings = lazy(() => import('./panel/settings/HrSettings'))
const Security = lazy(() => import('./panel/settings/Security'))
const Kvkk = lazy(() => import('./panel/settings/Kvkk'))
const Quotes = lazy(() => import('./panel/Quotes'))
const PurchaseOrders = lazy(() => import('./panel/PurchaseOrders'))
const Suppliers = lazy(() => import('./panel/Suppliers'))
const Cari = lazy(() => import('./panel/Cari'))
const IncomeExpense = lazy(() => import('./panel/IncomeExpense'))
const Reports = lazy(() => import('./panel/Reports'))
const AdminApp = lazy(() => import('./admin/AdminApp')) // platform yönetimi (ayrı oturum)
const LegalPage = lazy(() => import('./LegalPage'))
const PortalLogin = lazy(() => import('./PortalLogin'))

function Guard({ perm, children }) {
  const { can } = useStore()
  if (can(perm)) return children
  return (
    <div className="card mx-auto mt-16 max-w-md p-8 text-center">
      <div className="text-lg font-bold">Bu sayfaya erişim yetkiniz yok</div>
      <p className="mt-2 text-sm text-zinc-400">Erişim gerekiyorsa servis yöneticinizle görüşün.</p>
    </div>
  )
}

function RequireAuth({ children }) {
  const { ready, user } = useStore()
  if (!ready) return <div className="grid min-h-screen place-items-center text-sm text-zinc-500">Yükleniyor…</div>
  return user ? children : <Navigate to="/giris" replace />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <BrowserRouter>
        <Suspense fallback={<div className="p-8 text-sm text-zinc-500">Yükleniyor…</div>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/giris" element={<Login />} />
          <Route path="/portal/giris" element={<PortalLogin />} />
          <Route path="/portal" element={<Portal />} />
          <Route path="/portal/:token" element={<Portal />} />
          <Route path="/yonetim" element={<AdminApp />} />
          <Route path="/sifre-sifirla" element={<ResetPassword />} />
          <Route path="/dogrula" element={<VerifyEmail />} />
          <Route path="/yasal/:slug" element={<LegalPage />} />
          <Route path="/panel" element={<RequireAuth><PanelLayout /></RequireAuth>}>
            <Route index element={<Dashboard />} />
            <Route path="randevular" element={<Appointments />} />
            <Route path="is-emirleri" element={<WorkOrders />} />
            <Route path="is-akisi" element={<Kanban />} />
            <Route path="musteriler" element={<Customers />} />
            <Route path="araclar" element={<Vehicles />} />
            <Route path="stok" element={<Stock />} />
            <Route path="kasa" element={<Guard perm="kasa.gor"><Cash /></Guard>} />
            <Route path="teklifler" element={<Quotes />} />
            <Route path="siparisler" element={<Guard perm="stok.yaz"><PurchaseOrders /></Guard>} />
            <Route path="tedarikciler" element={<Suppliers />} />
            <Route path="cari" element={<Guard perm="cari"><Cari /></Guard>} />
            <Route path="gelir-gider" element={<Guard perm="kasa.gor"><IncomeExpense /></Guard>} />
            <Route path="raporlar" element={<Guard perm="rapor"><Reports /></Guard>} />
            <Route path="mesajlar" element={<Guard perm="mesaj"><Messages /></Guard>} />
            <Route path="personel" element={<Guard perm="yonetim"><Staff /></Guard>} />
            <Route path="gecmis" element={<Guard perm="gecmis.gor"><AuditLog /></Guard>} />
            {/* Ayarlar: bölümlerin çoğu yalnızca yöneticiye açık; güvenlik ve KVKK herkese */}
            <Route path="ayarlar" element={<SettingsLayout />}>
              <Route path="profil" element={<Guard perm="yonetim"><Settings /></Guard>} />
              <Route path="hizmetler" element={<Guard perm="yonetim"><Services /></Guard>} />
              <Route path="tutanak" element={<Guard perm="yonetim"><IntakeSettings /></Guard>} />
              <Route path="sablonlar" element={<Guard perm="yonetim"><Templates /></Guard>} />
              <Route path="muhasebe" element={<Guard perm="yonetim"><Accounting /></Guard>} />
              <Route path="durumlar" element={<Guard perm="yonetim"><Statuses /></Guard>} />
              <Route path="ik" element={<Guard perm="yonetim"><HrSettings /></Guard>} />
              <Route path="guvenlik" element={<Security />} />
              <Route path="kvkk" element={<Kvkk />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </StoreProvider>
  </StrictMode>,
)
