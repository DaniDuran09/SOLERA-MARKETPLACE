import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ArrowUpRight, Layers, ShieldCheck, Store, Truck } from 'lucide-react'
import { ApiError } from '@/api/client'
import { catalogApi } from '@/api/services'
import { ProductCard } from '@/components/catalog/ProductCard'
import { Button, ErrorState, ProductCardSkeleton } from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { flattenCategories, formatCurrency } from '@/lib/format'

export function HomePage() {
  const { user } = useAuth()

  const {
    data: categories,
    isLoading: loadingCategories,
  } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
    staleTime: 5 * 60_000,
  })

  const { data: trendingTags } = useQuery({
    queryKey: ['tags', 'trending'],
    queryFn: () => catalogApi.getTrendingTags(12),
    staleTime: 5 * 60_000,
  })

  const {
    data: productsRes,
    isLoading: loadingProducts,
    isError: productsError,
    error: productsErrObj,
    refetch: refetchProducts,
  } = useQuery({
    queryKey: ['products', { page: 1, limit: 8 }],
    queryFn: () => catalogApi.getProducts({ page: 1, limit: 8 }),
  })

  const products = productsRes?.data ?? []
  const heroProduct = products[0]
  const categoryMap = new Map(
    flattenCategories(categories ?? []).map((c) => [c.category_id, c.name])
  )
  const rootCategories = (categories ?? []).filter((c) => c.is_active)

  return (
    <div className="animate-fade-in">
      {/* Editorial Hero Section */}
      <section className="border-b border-line bg-stone/45">
        <div className="mx-auto grid max-w-[1360px] gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-10 lg:py-20">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-[0.22em] text-terracotta uppercase">
              Curaduría contemporánea · Comercio directo
            </p>
            <h1 className="mt-4 font-editorial text-4xl font-light leading-[1.08] text-ink sm:text-5xl lg:text-[60px]">
              Objetos bien hechos, vendedores verificados, entregas sin fricción.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-muted">
              Explora tecnología, moda y diseño de estudios y tiendas independientes. Cotiza envíos
              por vendedor en tiempo real y gestiona cada pedido desde un mismo lugar.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/catalog">
                <Button size="lg" variant="primary">
                  Explorar catálogo
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              </Link>
              <Link to={user?.is_seller ? '/seller' : '/seller/onboarding'}>
                <Button size="lg" variant="outline">
                  <Store className="h-4 w-4" strokeWidth={1.65} />
                  {user?.is_seller ? 'Abrir Seller Center' : 'Vender en SOLERA'}
                </Button>
              </Link>
            </div>

            {/* Subtle editorial trust strip */}
            <div className="mt-12 grid grid-cols-1 gap-4 border-t border-line pt-6 sm:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.6} />
                <div>
                  <p className="text-xs font-semibold text-ink">Envíos por vendedor</p>
                  <p className="mt-0.5 text-xs text-ink-subtle">
                    Elige paquetería y tarifa por cada tienda.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.6} />
                <div>
                  <p className="text-xs font-semibold text-ink">Pagos tokenizados</p>
                  <p className="mt-0.5 text-xs text-ink-subtle">
                    Stripe, PayPal y MercadoPago integrados.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Layers className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.6} />
                <div>
                  <p className="text-xs font-semibold text-ink">Inventario real</p>
                  <p className="mt-0.5 text-xs text-ink-subtle">
                    Disponibilidad y descuentos sincronizados.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Hero Editorial Feature Card */}
          <div className="lg:col-span-5">
            {heroProduct ? (
              <Link
                to={`/products/${heroProduct.public_id}`}
                className="group block overflow-hidden rounded-[6px] border border-line bg-surface"
              >
                <div className="relative aspect-[4/4] w-full overflow-hidden bg-stone">
                  {heroProduct.images?.[0] ? (
                    <img
                      src={heroProduct.images[0]}
                      alt={heroProduct.name}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-stone text-xs uppercase tracking-widest text-ink-subtle">
                      Destacado del catálogo
                    </div>
                  )}
                  <span className="absolute left-4 top-4 rounded-[2px] bg-surface/92 px-2.5 py-1 text-[10px] font-medium tracking-[0.18em] text-ink uppercase backdrop-blur-sm">
                    Destacado
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-4">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-ink-subtle">
                      {categoryMap.get(heroProduct.category_id) ?? heroProduct.category_id}
                    </p>
                    <p className="truncate font-editorial text-lg text-ink group-hover:text-terracotta">
                      {heroProduct.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-sm font-semibold text-ink">
                      {formatCurrency(heroProduct.final_price)}
                    </p>
                    <span className="inline-flex items-center gap-0.5 text-[11px] text-terracotta">
                      Ver pieza <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="flex aspect-[4/4] flex-col justify-between rounded-[6px] border border-line bg-ink p-8 text-surface">
                <span className="text-[11px] tracking-[0.2em] text-[#D99B84] uppercase">
                  Edición permanente
                </span>
                <div>
                  <p className="font-editorial text-3xl font-light leading-snug">
                    Catálogo vivo conectado en tiempo real a cada almacén.
                  </p>
                  <Link
                    to="/catalog"
                    className="mt-5 inline-flex items-center gap-2 text-xs font-medium tracking-wider text-surface uppercase underline underline-offset-4 hover:text-[#D99B84]"
                  >
                    Descubrir productos <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Dynamic Categories Directory */}
      <section className="mx-auto max-w-[1360px] px-4 pt-16 sm:px-6 lg:px-10">
        <div className="flex items-end justify-between border-b border-line pb-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
              Departamentos
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-normal text-ink sm:text-3xl">
              Explora por categoría
            </h2>
          </div>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-terracotta"
          >
            Ver todo <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loadingCategories ? (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton-shimmer h-28 rounded-[4px]" />
            ))}
          </div>
        ) : rootCategories.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {rootCategories.map((cat) => (
              <div
                key={cat.category_id}
                className="group flex flex-col justify-between rounded-[4px] border border-line bg-surface p-5 transition-colors hover:border-ink"
              >
                <div>
                  <Link
                    to={`/catalog?category_id=${encodeURIComponent(cat.category_id)}`}
                    className="flex items-center justify-between gap-2"
                  >
                    <h3 className="font-editorial text-lg font-medium text-ink group-hover:text-terracotta">
                      {cat.name}
                    </h3>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-terracotta"
                      strokeWidth={1.6}
                    />
                  </Link>
                  {cat.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                      {cat.description}
                    </p>
                  )}
                </div>

                {cat.children && cat.children.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3">
                    {cat.children.slice(0, 4).map((child) => (
                      <Link
                        key={child.category_id}
                        to={`/catalog?category_id=${encodeURIComponent(child.category_id)}`}
                        className="text-xs text-ink-muted hover:text-ink hover:underline"
                      >
                        {child.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-6 text-sm text-ink-muted">
            Las categorías aparecerán aquí en cuanto el servidor de catálogo responda.
          </p>
        )}
      </section>

      {/* Trending Tags Editorial Strip */}
      {trendingTags && trendingTags.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 pt-12 sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-center gap-2 border-y border-line py-4">
            <span className="mr-2 text-[11px] font-semibold tracking-[0.18em] text-ink-subtle uppercase">
              En tendencia:
            </span>
            {trendingTags.map((tag) => (
              <Link
                key={tag.tag_id}
                to={`/catalog?tag=${encodeURIComponent(tag.name)}`}
                className="rounded-[3px] border border-line bg-surface px-3 py-1 text-xs text-ink-muted transition-colors hover:border-ink hover:text-ink"
              >
                {tag.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Products Grid */}
      <section className="mx-auto max-w-[1360px] px-4 pt-16 sm:px-6 lg:px-10">
        <div className="flex items-end justify-between border-b border-line pb-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
              Selección actual
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-normal text-ink sm:text-3xl">
              Descubrimientos del catálogo
            </h2>
          </div>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-terracotta"
          >
            Explorar todos <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loadingProducts ? (
          <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : productsError ? (
          <div className="mt-8">
            <ErrorState
              message={
                productsErrObj instanceof ApiError
                  ? productsErrObj.message
                  : 'Error al consultar el catálogo de productos.'
              }
              onRetry={() => void refetchProducts()}
            />
          </div>
        ) : products.length > 0 ? (
          <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.public_id}
                product={product}
                categoryName={categoryMap.get(product.category_id)}
              />
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-ink-muted">No hay productos publicados por el momento.</p>
        )}
      </section>

      {/* Editorial Seller Invitation Band */}
      <section className="mx-auto max-w-[1360px] px-4 pt-20 sm:px-6 lg:px-10">
        <div className="grid gap-8 rounded-[6px] bg-forest px-6 py-12 text-surface sm:px-10 lg:grid-cols-12 lg:items-center lg:px-14">
          <div className="lg:col-span-8">
            <p className="text-[11px] font-medium tracking-[0.2em] text-[#B8D8CE] uppercase">
              SOLERA Seller Center
            </p>
            <h2 className="mt-3 font-editorial text-3xl font-light leading-tight text-surface sm:text-4xl">
              Convierte tu catálogo en una operación comercial escalable.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-surface/75">
              Registra tu RFC, configura tus almacenes, publica productos con atributos dinámicos,
              programa descuentos y gestiona guías de envío desde un espacio de trabajo dedicado.
            </p>
          </div>
          <div className="flex lg:col-span-4 lg:justify-end">
            <Link to={user?.is_seller ? '/seller' : '/seller/onboarding'}>
              <Button size="lg" variant="secondary">
                {user?.is_seller ? 'Entrar al Seller Center' : 'Comenzar como vendedor'}
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
