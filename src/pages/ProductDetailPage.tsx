import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  ChevronRight,
  ImageOff,
  MessageSquare,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Truck,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { cartApi, catalogApi, chatApi } from '@/api/services'
import { Button, ErrorState, StatusBadge } from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import {
  findCategoryById,
  formatCurrency,
  formatDate,
  getDiscountPercent,
} from '@/lib/format'

export function ProductDetailPage() {
  const { publicId } = useParams<{ publicId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { isAuthenticated, user } = useAuth()
  const toast = useToast()

  const [activeImageIdx, setActiveImageIdx] = useState(0)
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({})
  const [quantity, setQuantity] = useState(1)
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string>>({})

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
    staleTime: 5 * 60_000,
  })

  const {
    data: product,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['product', publicId],
    queryFn: () => catalogApi.getProductDetail(publicId!),
    enabled: Boolean(publicId),
  })

  // Separate selectable variant arrays (e.g. SizeOptions: ["S", "M", "L"]) from static specs
  const { variantGroups, specEntries } = useMemo(() => {
    const groups: Array<{ key: string; label: string; options: string[] }> = []
    const specs: Array<{ key: string; value: string }> = []
    if (!product?.attributes) return { variantGroups: groups, specEntries: specs }

    for (const [key, val] of Object.entries(product.attributes)) {
      if (Array.isArray(val) && val.length > 0 && val.every((v) => typeof v === 'string')) {
        const cleanLabel = key.replace(/Options$/i, '')
        groups.push({ key: cleanLabel, label: cleanLabel, options: val as string[] })
      } else if (val !== null && val !== undefined) {
        specs.push({
          key,
          value: typeof val === 'object' ? JSON.stringify(val) : String(val),
        })
      }
    }
    return { variantGroups: groups, specEntries: specs }
  }, [product])

  useEffect(() => {
    setActiveImageIdx(0)
    setQuantity(1)
    const defaults: Record<string, string> = {}
    for (const group of variantGroups) {
      if (group.options[0]) defaults[group.key] = group.options[0]
    }
    setSelectedAttributes(defaults)
  }, [publicId, variantGroups])

  const addToCartMutation = useMutation({
    mutationFn: (goToCheckout: boolean) =>
      cartApi
        .upsertItem({
          product_public_id: product!.public_id,
          quantity,
          selected_attributes:
            Object.keys(selectedAttributes).length > 0 ? selectedAttributes : null,
        })
        .then((cart) => ({ cart, goToCheckout })),
    onSuccess: ({ cart, goToCheckout }) => {
      queryClient.setQueryData(['cart'], cart)
      if (goToCheckout) {
        navigate('/checkout')
      } else {
        toast.success('Agregado a tu bolsa', `${quantity} × ${product?.name}`)
      }
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        toast.error('Stock insuficiente', err.message)
      } else {
        toast.error(
          'No se pudo agregar al carrito',
          err instanceof ApiError ? err.message : 'Intenta de nuevo.'
        )
      }
    },
  })

  const startChatMutation = useMutation({
    mutationFn: () =>
      chatApi.createOrGetConversation({
        seller_id: product!.seller_id!,
        product_public_id: product!.public_id,
      }),
    onSuccess: (conv) => {
      navigate(`/messages?c=${encodeURIComponent(conv.public_id)}`)
    },
    onError: (err) => {
      toast.error(
        'No se pudo iniciar la conversación',
        err instanceof ApiError ? err.message : 'Intenta nuevamente.'
      )
    },
  })

  const handleContactSeller = () => {
    if (!isAuthenticated) {
      toast.info('Inicia sesión para escribir al vendedor')
      navigate('/auth', { state: { from: `/products/${publicId}` } })
      return
    }
    startChatMutation.mutate()
  }

  const handleAdd = (goToCheckout = false) => {
    if (!isAuthenticated) {
      toast.info('Inicia sesión para continuar', 'Tu carrito se sincroniza con tu cuenta.')
      navigate('/auth', { state: { from: `/products/${publicId}` } })
      return
    }
    addToCartMutation.mutate(goToCheckout)
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="skeleton-shimmer aspect-[4/5] rounded-[4px] lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <div className="skeleton-shimmer h-4 w-28 rounded" />
            <div className="skeleton-shimmer h-10 w-3/4 rounded" />
            <div className="skeleton-shimmer h-8 w-40 rounded" />
            <div className="skeleton-shimmer h-28 w-full rounded" />
          </div>
        </div>
      </div>
    )
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-10">
        <ErrorState
          title="Producto no disponible"
          message={
            error instanceof ApiError
              ? error.message
              : 'No encontramos el producto solicitado.'
          }
          onRetry={() => void refetch()}
        />
      </div>
    )
  }

  const category = findCategoryById(categories ?? [], product.category_id)
  const images = product.images ?? []
  const activeImage = images[activeImageIdx]
  const discountPct = getDiscountPercent(product.base_price, product.final_price)
  const isUnavailable = product.status !== 'ACTIVE' || product.stock_available <= 0

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-10">
      {/* Breadcrumb */}
      <nav aria-label="Ruta de navegación" className="mb-8 flex items-center gap-2 text-xs text-ink-subtle">
        <Link to="/" className="hover:text-ink">
          Inicio
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/catalog" className="hover:text-ink">
          Catálogo
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link
          to={`/catalog?category_id=${encodeURIComponent(product.category_id)}`}
          className="hover:text-ink"
        >
          {category?.name ?? product.category_id}
        </Link>
      </nav>

      <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Left: Image Gallery */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-[6px] border border-line bg-stone/60">
            <div className="aspect-[4/4] w-full">
              {activeImage && !failedImages[activeImageIdx] ? (
                <img
                  src={activeImage}
                  alt={product.name}
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [activeImageIdx]: true }))
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-subtle">
                  <ImageOff className="h-10 w-10" strokeWidth={1.3} />
                  <span className="text-xs uppercase tracking-widest">Imagen no disponible</span>
                </div>
              )}
            </div>
          </div>

          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2.5">
              {images.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-square overflow-hidden rounded-[4px] border transition-colors ${
                    idx === activeImageIdx
                      ? 'border-ink ring-1 ring-ink'
                      : 'border-line opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={src} alt={`${product.name} ${idx + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Specifications Table */}
          {specEntries.length > 0 && (
            <div className="mt-10 border-t border-line pt-8">
              <h2 className="font-editorial text-xl font-normal text-ink">
                Especificaciones del producto
              </h2>
              <dl className="mt-4 divide-y divide-line border-y border-line">
                {specEntries.map(({ key, value }) => (
                  <div key={key} className="grid grid-cols-3 gap-4 py-3 text-sm">
                    <dt className="font-medium text-ink-muted">{key}</dt>
                    <dd className="col-span-2 text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>

        {/* Right: Sticky Purchase Rail */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-6 rounded-[6px] border border-line bg-surface p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium tracking-[0.16em] text-ink-subtle uppercase">
                {category?.name ?? product.category_id}
              </span>
              {isUnavailable ? (
                <StatusBadge label="Sin stock" tone="danger" />
              ) : product.stock_available <= 5 ? (
                <StatusBadge label={`Últimas ${product.stock_available} pzas`} tone="warning" />
              ) : (
                <StatusBadge label={`${product.stock_available} disponibles`} tone="success" />
              )}
            </div>

            <div>
              <h1 className="font-editorial text-3xl font-normal leading-tight text-ink">
                {product.name}
              </h1>
              {product.seller_id && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    <Store className="h-3.5 w-3.5 text-forest" strokeWidth={1.6} />
                    Vendido por tienda verificada{' '}
                    <span className="font-mono">#{product.seller_id}</span>
                  </p>
                  {user?.seller_info?.seller_id !== product.seller_id && (
                    <button
                      type="button"
                      disabled={startChatMutation.isPending}
                      onClick={handleContactSeller}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-ink underline underline-offset-4 transition-colors hover:text-terracotta disabled:opacity-50"
                    >
                      <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.6} />
                      Preguntar al vendedor
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Pricing & Active Discount */}
            <div className="border-y border-line py-5">
              <div className="flex items-baseline gap-3 tabular-nums">
                <span className="text-3xl font-semibold text-ink">
                  {formatCurrency(product.final_price)}
                </span>
                {product.final_price < product.base_price && (
                  <>
                    <span className="text-base text-ink-subtle line-through">
                      {formatCurrency(product.base_price)}
                    </span>
                    {discountPct && (
                      <span className="rounded-[2px] bg-terracotta px-2 py-0.5 font-mono text-xs font-medium text-surface">
                        -{discountPct}%
                      </span>
                    )}
                  </>
                )}
              </div>

              {product.active_discount && (
                <div className="mt-3 flex items-center justify-between rounded-[4px] bg-terracotta-soft px-3 py-2 text-xs text-terracotta-dark">
                  <span className="font-medium">{product.active_discount.title}</span>
                  <span>Vigente hasta {formatDate(product.active_discount.ends_at)}</span>
                </div>
              )}
            </div>

            {/* Dynamic Variant Selectors */}
            {variantGroups.length > 0 && (
              <div className="space-y-4">
                {variantGroups.map((group) => (
                  <div key={group.key}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium tracking-wider text-ink uppercase">
                        {group.label}
                      </span>
                      <span className="text-ink-muted">{selectedAttributes[group.key]}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {group.options.map((opt) => {
                        const selected = selectedAttributes[group.key] === opt
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setSelectedAttributes((prev) => ({ ...prev, [group.key]: opt }))
                            }
                            className={`flex h-9 min-w-[44px] items-center justify-center rounded-[4px] border px-3 text-xs font-medium transition-colors ${
                              selected
                                ? 'border-ink bg-ink text-surface'
                                : 'border-line bg-canvas text-ink hover:border-ink'
                            }`}
                          >
                            {selected && <Check className="mr-1 h-3 w-3" strokeWidth={2} />}
                            {opt}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quantity & Actions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium tracking-wider text-ink uppercase">
                  Cantidad
                </span>
                <div className="flex items-center rounded-[4px] border border-line bg-canvas">
                  <button
                    type="button"
                    disabled={quantity <= 1 || isUnavailable}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Disminuir cantidad"
                    className="flex h-9 w-9 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-medium tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= product.stock_available || isUnavailable}
                    onClick={() =>
                      setQuantity((q) => Math.min(product.stock_available, q + 1))
                    }
                    aria-label="Aumentar cantidad"
                    className="flex h-9 w-9 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 pt-2">
                <Button
                  type="button"
                  size="lg"
                  variant="primary"
                  fullWidth
                  disabled={isUnavailable}
                  loading={addToCartMutation.isPending}
                  onClick={() => handleAdd(false)}
                >
                  <ShoppingBag className="h-4 w-4" strokeWidth={1.65} />
                  {isUnavailable ? 'Agotado' : 'Agregar a la bolsa'}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="secondary"
                  fullWidth
                  disabled={isUnavailable || addToCartMutation.isPending}
                  onClick={() => handleAdd(true)}
                >
                  Comprar ahora
                </Button>
              </div>
            </div>

            {/* Guarantees */}
            <div className="space-y-2.5 border-t border-line pt-5 text-xs text-ink-muted">
              <div className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0 text-ink-subtle" strokeWidth={1.6} />
                <span>Cotización de envío por vendedor disponible en checkout.</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-ink-subtle" strokeWidth={1.6} />
                <span>Inventario verificado al momento de confirmar tu compra.</span>
              </div>
            </div>

            {/* Tags */}
            {product.tags && product.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-4">
                <Tag className="mr-1 h-3.5 w-3.5 text-ink-subtle" strokeWidth={1.6} />
                {product.tags.map((t) => (
                  <Link
                    key={t}
                    to={`/catalog?tag=${encodeURIComponent(t)}`}
                    className="rounded-[3px] border border-line bg-canvas px-2 py-0.5 text-[11px] text-ink-muted hover:border-ink hover:text-ink"
                  >
                    {t}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
