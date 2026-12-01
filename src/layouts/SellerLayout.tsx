import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  BarChart3,
  Box,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  Truck,
  Warehouse,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'

const SELLER_NAV = [
  { to: '/seller', label: 'Resumen', icon: LayoutGrid, end: true },
  { to: '/seller/metrics', label: 'Métricas', icon: BarChart3, end: true },
  { to: '/seller/products', label: 'Productos y precios', icon: Box, end: true },
  { to: '/seller/products/new', label: 'Publicar producto', icon: PlusCircle, end: true },
  { to: '/seller/warehouses', label: 'Almacenes', icon: Warehouse, end: true },
  { to: '/seller/shipments', label: 'Envíos y guías', icon: Truck, end: true },
  { to: '/seller/messages', label: 'Mensajes', icon: MessageSquare, end: true },
]

export function SellerLayout() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    toast.info('Sesión cerrada')
    navigate('/')
  }

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <div>
            <Link to="/seller" className="font-editorial text-xl font-medium text-surface">
              SOLERA
            </Link>
            <p className="mt-0.5 text-[10px] tracking-[0.2em] text-surface/55 uppercase">
              Seller Center
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-surface/60 hover:text-surface lg:hidden"
            aria-label="Cerrar navegación"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user?.seller_info && (
          <div className="mx-4 mt-4 rounded-[4px] border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <p className="text-xs font-medium text-surface">
              {user.first_name} {user.last_name}
            </p>
            <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-surface/60">
              <span>RFC: {user.seller_info.rfc ?? '—'}</span>
              {user.seller_info.seller_id && <span>#{user.seller_info.seller_id}</span>}
            </div>
          </div>
        )}

        <nav className="mt-5 space-y-1 px-3">
          {SELLER_NAV.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-terracotta text-surface font-medium'
                      : 'text-surface/75 hover:bg-white/[0.06] hover:text-surface'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.65} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="space-y-1 border-t border-white/10 p-3">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-surface/75 transition-colors hover:bg-white/[0.06] hover:text-surface"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          Volver a la tienda
        </Link>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-surface/60 transition-colors hover:bg-white/[0.06] hover:text-[#FCA5A5]"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          Cerrar sesión
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Sidebar (fixed height to viewport, always visible) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-ink text-surface lg:flex">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-ink/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 bg-ink text-surface">{navContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex items-center gap-2 text-sm font-medium text-ink"
          >
            <Menu className="h-5 w-5" strokeWidth={1.6} />
            <span>Seller Center</span>
          </button>
          <Link to="/" className="text-xs text-ink-muted hover:text-ink">
            Ver tienda
          </Link>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 lg:px-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
