import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  ImageOff,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { cartApi } from '@/api/services'
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
} from '@/components/ui/Primitives'
import { useToast } from '@/context/ToastContext'
import { formatCurrency } from '@/lib/format'
import type { CartItemResponse } from '@/types/api'

export function CartPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [itemToRemove, setItemToRemove] = useState<CartItemResponse | null>(null)
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null)

  const {
    data: cart,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['cart'],
    queryFn: cartApi.getCart,
  })

  const updateQtyMutation = useMutation({
    mutationFn: ({ item, quantity }: { item: CartItemResponse; quantity: number }) => {
      setUpdatingItemId(item.item_id)
      return cartApi.upsertItem({
        product_public_id: item.product_public_id,
        quantity,
        selected_attributes: item.selected_attributes ?? null,
      })
    },
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(['cart'], updatedCart)
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError && err.status === 409
          ? 'Stock insuficiente'
          : 'Error al actualizar cantidad',
        err instanceof ApiError ? err.message : 'Intenta nuevamente.'
      )
    },
    onSettled: () => setUpdatingItemId(null),
  })

  const removeMutation = useMutation({
    mutationFn: (itemId: string) => cartApi.removeItem(itemId),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(['cart'], updatedCart)
      toast.info('Artículo eliminado de tu bolsa')
      setItemToRemove(null)
    },
    onError: (err) => {
      toast.error(
        'No se pudo eliminar el artículo',
        err instanceof ApiError ? err.message : 'Intenta nuevamente.'
      )
    },
  })

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-10">
        <div className="skeleton-shimmer h-9 w-48 rounded" />
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="skeleton-shimmer h-32 rounded-[6px]" />
            <div className="skeleton-shimmer h-32 rounded-[6px]" />
          </div>
          <div className="skeleton-shimmer h-64 rounded-[6px] lg:col-span-4" />
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-10">
        <ErrorState
          message={error instanceof ApiError ? error.message : 'No pudimos cargar tu carrito.'}
          onRetry={() => void refetch()}
        />
      </div>
    )
  }

  const items = cart?.items ?? []

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-10">
      <div className="border-b border-line pb-5">
        <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
          Bolsa de compra
        </p>
        <h1 className="mt-1 font-editorial text-3xl font-normal text-ink sm:text-4xl">
          Tu selección ({items.reduce((acc, i) => acc + i.quantity, 0)})
        </h1>
      </div>

      {items.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={<ShoppingBag className="h-5 w-5" strokeWidth={1.6} />}
            title="Tu bolsa está vacía"
            description="Explora el catálogo y agrega tus productos favoritos. Los precios y descuentos se sincronizan automáticamente."
            action={
              <Link to="/catalog">
                <Button variant="primary">
                  Explorar catálogo
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          {/* Items List */}
          <div className="divide-y divide-line border-y border-line lg:col-span-8">
            {items.map((item) => {
              const isBusy = updatingItemId === item.item_id
              const attrEntries = item.selected_attributes
                ? Object.entries(item.selected_attributes)
                : []
              return (
                <div key={item.item_id} className="flex gap-4 py-6 sm:gap-6">
                  <Link
                    to={`/products/${item.product_public_id}`}
                    className="h-28 w-24 shrink-0 overflow-hidden rounded-[4px] border border-line bg-stone/60 sm:h-32 sm:w-28"
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.product_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-ink-subtle">
                        <ImageOff className="h-5 w-5" strokeWidth={1.4} />
                      </div>
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <Link
                          to={`/products/${item.product_public_id}`}
                          className="font-medium text-ink transition-colors hover:text-terracotta"
                        >
                          {item.product_name}
                        </Link>
                        {item.seller_id && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-subtle">
                            <Store className="h-3 w-3" />
                            Vendedor #{item.seller_id}
                          </p>
                        )}
                        {attrEntries.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2 text-xs text-ink-muted">
                            {attrEntries.map(([k, v]) => (
                              <span
                                key={k}
                                className="rounded-[3px] border border-line bg-surface px-2 py-0.5"
                              >
                                {k}: <strong className="font-medium text-ink">{v}</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        <p className="text-sm font-semibold text-ink">
                          {formatCurrency(item.subtotal)}
                        </p>
                        {item.final_unit_price < item.unit_price && (
                          <p className="text-xs text-ink-subtle line-through">
                            {formatCurrency(item.unit_price * item.quantity)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center rounded-[4px] border border-line bg-surface">
                        <button
                          type="button"
                          disabled={isBusy || item.quantity <= 1}
                          onClick={() =>
                            updateQtyMutation.mutate({ item, quantity: item.quantity - 1 })
                          }
                          aria-label="Disminuir cantidad"
                          className="flex h-8 w-8 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-9 text-center font-mono text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            updateQtyMutation.mutate({ item, quantity: item.quantity + 1 })
                          }
                          aria-label="Aumentar cantidad"
                          className="flex h-8 w-8 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setItemToRemove(item)}
                        className="inline-flex items-center gap-1.5 text-xs text-ink-subtle transition-colors hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Summary Rail */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-[6px] border border-line bg-surface p-6">
              <h2 className="font-editorial text-xl font-normal text-ink">Resumen</h2>
              <dl className="mt-5 space-y-3 border-b border-line pb-5 text-sm tabular-nums">
                <div className="flex justify-between text-ink-muted">
                  <dt>Subtotal</dt>
                  <dd className="text-ink">{formatCurrency(cart?.subtotal)}</dd>
                </div>
                {(cart?.discount_total ?? 0) > 0 && (
                  <div className="flex justify-between text-terracotta">
                    <dt>Descuentos aplicados</dt>
                    <dd>-{formatCurrency(cart?.discount_total)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-ink-muted">
                  <dt>Envío</dt>
                  <dd className="text-xs text-ink-subtle">Se calcula en checkout</dd>
                </div>
              </dl>

              <div className="mt-5 flex items-baseline justify-between tabular-nums">
                <span className="text-sm font-medium text-ink">Total estimado</span>
                <span className="text-xl font-semibold text-ink">
                  {formatCurrency(cart?.estimated_total)}
                </span>
              </div>

              <Button
                type="button"
                size="lg"
                variant="primary"
                fullWidth
                className="mt-6"
                onClick={() => navigate('/checkout')}
              >
                Continuar al checkout
                <ArrowRight className="h-4 w-4" />
              </Button>

              <Link
                to="/catalog"
                className="mt-3 block text-center text-xs text-ink-muted hover:text-ink hover:underline"
              >
                Seguir explorando productos
              </Link>
            </div>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(itemToRemove)}
        onClose={() => setItemToRemove(null)}
        onConfirm={() => itemToRemove && removeMutation.mutate(itemToRemove.item_id)}
        loading={removeMutation.isPending}
        title="Eliminar artículo"
        description={`¿Deseas quitar "${itemToRemove?.product_name ?? ''}" de tu bolsa de compra?`}
        confirmLabel="Eliminar"
      />
    </div>
  )
}
