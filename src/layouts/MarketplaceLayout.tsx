import { useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Search,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react'
import { cartApi, catalogApi } from '@/api/services'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'

export function MarketplaceLayout() {
  const navigate = useNavigate()
  const { isAuthenticated, user, logout } = useAuth()
  const toast = useToast()
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
    staleTime: 5 * 60_000,
  })

  const { data: cart } = useQuery({
    queryKey: ['cart'],
    queryFn: cartApi.getCart,
    enabled: isAuthenticated,
    staleTime: 30_000,
  })

  const cartItemCount = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0
  const topCategories = (categories ?? []).filter((c) => c.is_active).slice(0, 5)

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    navigate(trimmed ? `/catalog?q=${encodeURIComponent(trimmed)}` : '/catalog')
    setMobileMenuOpen(false)
  }

  const handleLogout = async () => {
    setAccountMenuOpen(false)
    await logout()
    toast.info('Sesión cerrada', 'Has salido de tu cuenta correctamente.')
    navigate('/')
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Top announcement hairline */}
      <div className="border-b border-line bg-ink text-surface">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between px-4 py-2 text-[11px] tracking-wider sm:px-6 lg:px-10">
          <span className="uppercase text-surface/80">
            Envíos multi-vendedor con seguimiento en tiempo real
          </span>
          <Link
            to={user?.is_seller ? '/seller' : '/seller/onboarding'}
            className="hidden items-center gap-1.5 font-medium text-surface transition-colors hover:text-[#E8B4A0] sm:inline-flex"
          >
            <Store className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>{user?.is_seller ? 'Ir a Seller Center' : 'Vender en SOLERA'}</span>
          </Link>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          {/* Left: Mobile toggle + Wordmark */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Abrir menú"
              className="rounded-[4px] p-1.5 text-ink hover:bg-stone lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" strokeWidth={1.6} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.6} />
              )}
            </button>

            <Link to="/" className="flex items-baseline gap-2">
              <span className="font-editorial text-2xl font-medium tracking-[-0.03em] text-ink">
                SOLERA
              </span>
              <span className="hidden text-[10px] tracking-[0.2em] text-ink-subtle uppercase sm:inline">
                Market
              </span>
            </Link>
          </div>

          {/* Center: Desktop Nav + Search */}
          <nav className="hidden items-center gap-6 lg:flex">
            <NavLink
              to="/catalog"
              className={({ isActive }) =>
                `text-sm transition-colors ${
                  isActive ? 'font-medium text-terracotta' : 'text-ink-muted hover:text-ink'
                }`
              }
            >
              Catálogo
            </NavLink>
            {topCategories.map((cat) => (
              <Link
                key={cat.category_id}
                to={`/catalog?category_id=${encodeURIComponent(cat.category_id)}`}
                className="text-sm text-ink-muted transition-colors hover:text-ink"
              >
                {cat.name}
              </Link>
            ))}
          </nav>

          {/* Right: Search + Account + Cart */}
          <div className="flex items-center gap-2 sm:gap-3">
            <form onSubmit={handleSearch} className="relative hidden md:block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
                strokeWidth={1.6}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar productos o tags..."
                aria-label="Buscar productos"
                className="h-9 w-56 rounded-[4px] border border-line bg-surface pl-9 pr-3 text-xs text-ink placeholder:text-ink-subtle transition-all focus:w-72 focus:border-ink focus:outline-none"
              />
            </form>

            {isAuthenticated ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  className="flex h-9 items-center gap-2 rounded-[4px] border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-line-strong"
                >
                  <User className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
                  <span className="hidden max-w-[110px] truncate sm:inline">
                    {user?.first_name ?? 'Mi cuenta'}
                  </span>
                </button>

                {accountMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setAccountMenuOpen(false)}
                    />
                    <div className="animate-fade-in absolute right-0 z-40 mt-2 w-56 rounded-[6px] border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(24,23,21,0.1)]">
                      {user && (
                        <div className="border-b border-line px-3 py-2.5">
                          <p className="truncate text-xs font-semibold text-ink">
                            {user.first_name} {user.last_name}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                            {user.phone?.country_code} {user.phone?.number ?? user.public_id}
                          </p>
                        </div>
                      )}
                      <div className="py-1">
                        <Link
                          to="/account"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-ink-muted hover:bg-stone hover:text-ink"
                        >
                          <User className="h-3.5 w-3.5" strokeWidth={1.6} />
                          Perfil, direcciones y pagos
                        </Link>
                        <Link
                          to="/orders"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-ink-muted hover:bg-stone hover:text-ink"
                        >
                          <Package className="h-3.5 w-3.5" strokeWidth={1.6} />
                          Mis pedidos y envíos
                        </Link>
                        <Link
                          to="/messages"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-ink-muted hover:bg-stone hover:text-ink"
                        >
                          <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.6} />
                          Mensajes
                        </Link>
                        <Link
                          to={user?.is_seller ? '/seller' : '/seller/onboarding'}
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-forest hover:bg-forest-soft"
                        >
                          <Store className="h-3.5 w-3.5" strokeWidth={1.6} />
                          {user?.is_seller ? 'Seller Center' : 'Convertirme en vendedor'}
                        </Link>
                      </div>
                      <div className="border-t border-line pt-1">
                        <button
                          type="button"
                          onClick={() => void handleLogout()}
                          className="flex w-full items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-danger hover:bg-[#FCECEC]"
                        >
                          <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
                          Cerrar sesión
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <Link
                to="/auth"
                className="flex h-9 items-center gap-1.5 rounded-[4px] border border-ink bg-ink px-3.5 text-xs font-medium text-surface transition-colors hover:bg-[#2C2A26]"
              >
                <User className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Ingresar</span>
              </Link>
            )}

            <Link
              to="/cart"
              aria-label="Carrito de compra"
              className="relative flex h-9 items-center gap-2 rounded-[4px] border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-ink"
            >
              <ShoppingBag className="h-4 w-4" strokeWidth={1.6} />
              <span className="hidden sm:inline">Bolsa</span>
              {cartItemCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-[3px] bg-terracotta px-1.5 font-mono text-[11px] font-medium text-surface tabular-nums">
                  {cartItemCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-line bg-surface px-4 py-4 lg:hidden">
            <form onSubmit={handleSearch} className="relative mb-4">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
                strokeWidth={1.6}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar productos o tags..."
                className="h-10 w-full rounded-[4px] border border-line bg-canvas pl-9 pr-3 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </form>
            <div className="flex flex-col gap-1">
              <Link
                to="/catalog"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-[4px] px-2.5 py-2 text-sm font-medium text-ink hover:bg-stone"
              >
                Explorar catálogo
              </Link>
              {topCategories.map((cat) => (
                <Link
                  key={cat.category_id}
                  to={`/catalog?category_id=${encodeURIComponent(cat.category_id)}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-[4px] px-2.5 py-2 text-sm text-ink-muted hover:bg-stone hover:text-ink"
                >
                  {cat.name}
                </Link>
              ))}
              <div className="my-2 border-t border-line" />
              <Link
                to={user?.is_seller ? '/seller' : '/seller/onboarding'}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-[4px] px-2.5 py-2 text-sm font-medium text-forest hover:bg-forest-soft"
              >
                <Store className="h-4 w-4" strokeWidth={1.6} />
                {user?.is_seller ? 'Seller Center' : 'Vender en SOLERA'}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Page Body */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Editorial Footer */}
      <footer className="mt-20 border-t border-line bg-stone/60">
        <div className="mx-auto max-w-[1360px] px-4 py-14 sm:px-6 lg:px-10">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <span className="font-editorial text-2xl font-medium tracking-[-0.03em] text-ink">
                SOLERA
              </span>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-muted">
                Marketplace contemporáneo diseñado para conectar compradores exigentes con
                vendedores verificados, envíos transparentes y catálogos en tiempo real.
              </p>
            </div>
            <div className="md:col-span-2">
              <h4 className="text-xs font-semibold tracking-wider text-ink uppercase">Explorar</h4>
              <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                <li>
                  <Link to="/catalog" className="hover:text-ink">
                    Catálogo completo
                  </Link>
                </li>
                <li>
                  <Link to="/cart" className="hover:text-ink">
                    Bolsa de compra
                  </Link>
                </li>
                <li>
                  <Link to="/orders" className="hover:text-ink">
                    Rastreo de pedidos
                  </Link>
                </li>
              </ul>
            </div>
            <div className="md:col-span-2">
              <h4 className="text-xs font-semibold tracking-wider text-ink uppercase">Cuenta</h4>
              <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                <li>
                  <Link to="/account" className="hover:text-ink">
                    Mi perfil
                  </Link>
                </li>
                <li>
                  <Link to="/account?tab=addresses" className="hover:text-ink">
                    Direcciones
                  </Link>
                </li>
                <li>
                  <Link to="/account?tab=payments" className="hover:text-ink">
                    Métodos de pago
                  </Link>
                </li>
              </ul>
            </div>
            <div className="md:col-span-3">
              <h4 className="text-xs font-semibold tracking-wider text-ink uppercase">
                Para vendedores
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                <li>
                  <Link to="/seller/onboarding" className="hover:text-ink">
                    Activar cuenta de vendedor
                  </Link>
                </li>
                <li>
                  <Link to="/seller" className="hover:text-ink">
                    Seller Center
                  </Link>
                </li>
                <li>
                  <Link to="/seller/products/new" className="hover:text-ink">
                    Publicar producto
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-line pt-6 text-xs text-ink-subtle sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} SOLERA Commerce. Todos los derechos reservados.</span>
            <span className="text-[11px] tracking-wide">Comercio verificado · México</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
