import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Check,
  CreditCard,
  Lock,
  MapPin,
  Plus,
  Store,
  Truck,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { cartApi, ordersApi, userApi } from '@/api/services'
import {
  AddressFormModal,
  PaymentMethodFormModal,
} from '@/components/account/AccountModals'
import { Button, EmptyState, ErrorState } from '@/components/ui/Primitives'
import { useToast } from '@/context/ToastContext'
import { formatCurrency } from '@/lib/format'

export function CheckoutPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null)
  const [selectedPaymentId, setSelectedPaymentId] = useState<number | null>(null)
  const [shippingBySeller, setShippingBySeller] = useState<Record<number, number>>({})
  const [addressModalOpen, setAddressModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)

  const { data: cart, isLoading: loadingCart } = useQuery({
    queryKey: ['cart'],
    queryFn: cartApi.getCart,
  })

  const { data: addresses = [], isLoading: loadingAddresses } = useQuery({
    queryKey: ['user', 'addresses'],
    queryFn: userApi.getAddresses,
  })

  const {
    data: paymentMethods = [],
    isLoading: loadingPayments,
    isError: paymentsError,
    error: paymentsErrObj,
    refetch: refetchPayments,
  } = useQuery({
    queryKey: ['user', 'payment-methods'],
    queryFn: userApi.getPaymentMethods,
  })

  useEffect(() => {
    if (!selectedAddressId && addresses.length > 0) {
      setSelectedAddressId(addresses[0].id)
    }
  }, [addresses, selectedAddressId])

  useEffect(() => {
    if (!selectedPaymentId && paymentMethods.length > 0) {
      const preferred = paymentMethods.find((p) => p.is_default) ?? paymentMethods[0]
      setSelectedPaymentId(preferred.id)
    }
  }, [paymentMethods, selectedPaymentId])

  const {
    data: shippingQuotes = [],
    isLoading: loadingShipping,
    isError: shippingError,
    error: shippingErrObj,
    refetch: refetchShipping,
  } = useQuery({
    queryKey: ['checkout', 'shipping-options', selectedAddressId],
    queryFn: () => cartApi.getShippingOptions(selectedAddressId!),
    enabled: Boolean(selectedAddressId) && (cart?.items.length ?? 0) > 0,
  })

  // Auto-select first shipping option per seller whenever quotes load
  useEffect(() => {
    if (shippingQuotes.length === 0) return
    setShippingBySeller((prev) => {
      const next: Record<number, number> = {}
      for (const quote of shippingQuotes) {
        const existing = prev[quote.seller_id]
        const validExisting = quote.methods.some((m) => m.shipping_method_id === existing)
        if (validExisting) {
          next[quote.seller_id] = existing
        } else if (quote.methods[0]) {
          next[quote.seller_id] = quote.methods[0].shipping_method_id
        }
      }
      return next
    })
  }, [shippingQuotes])

  const shippingTotal = useMemo(() => {
    let total = 0
    for (const quote of shippingQuotes) {
      const chosenId = shippingBySeller[quote.seller_id]
      const method = quote.methods.find((m) => m.shipping_method_id === chosenId)
      if (method) total += method.cost
    }
    return total
  }, [shippingQuotes, shippingBySeller])

  const checkoutMutation = useMutation({
    mutationFn: cartApi.checkout,
    onSuccess: (order) => {
      void queryClient.invalidateQueries({ queryKey: ['cart'] })
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      toast.success('Compra confirmada', `Orden #${order.order_id} creada exitosamente.`)
      navigate(`/orders/${order.order_id}?confirmed=1`, { replace: true })
    },
    onError: async (err) => {
      if (err instanceof ApiError && err.status === 409) {
        toast.error('Conflicto de inventario', err.message)
        return
      }

      // Recuperación automática si el backend creó la orden pero expiró el timeout (500)
      // o si el carrito ya se cerró al procesarse la orden
      const isPossibleTimeoutOrClosedCart =
        err instanceof ApiError &&
        (err.status >= 500 || err.message.toLowerCase().includes('carrito'))

      if (isPossibleTimeoutOrClosedCart) {
        try {
          const [freshCart, latestOrders] = await Promise.all([
            cartApi.getCart(),
            ordersApi.getOrders(1, 1),
          ])
          const latest = latestOrders.data?.[0]
          const isRecentOrder =
            latest && Date.now() - new Date(latest.created_at).getTime() < 90_000

          if (freshCart.items.length === 0 && isRecentOrder) {
            queryClient.setQueryData(['cart'], freshCart)
            void queryClient.invalidateQueries({ queryKey: ['orders'] })
            toast.success('Compra confirmada', `Orden #${latest.order_id} creada exitosamente.`)
            navigate(`/orders/${latest.order_id}?confirmed=1`, { replace: true })
            return
          }
        } catch {
          // Si no se puede verificar, mostrar el error original
        }
      }

      toast.error(
        'No se pudo procesar tu compra',
        err instanceof ApiError ? err.message : 'Verifica tus datos e intenta de nuevo.'
      )
    },
  })

  const hasValidPayment =
    Boolean(selectedPaymentId) && paymentMethods.some((p) => p.id === selectedPaymentId)

  const canSubmit =
    !checkoutMutation.isPending &&
    Boolean(selectedAddressId) &&
    hasValidPayment &&
    shippingQuotes.length > 0 &&
    shippingQuotes.every((q) => Boolean(shippingBySeller[q.seller_id]))

  const handleCheckout = () => {
    if (!canSubmit || !selectedAddressId || !selectedPaymentId || checkoutMutation.isPending) return
    checkoutMutation.mutate({
      shipping_address_id: selectedAddressId,
      payment_method_id: selectedPaymentId,
      seller_shipping_selections: shippingQuotes.map((q) => ({
        seller_id: q.seller_id,
        shipping_method_id: shippingBySeller[q.seller_id],
      })),
    })
  }

  if (loadingCart) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-10">
        <div className="skeleton-shimmer h-9 w-56 rounded" />
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="skeleton-shimmer h-44 rounded-[6px]" />
            <div className="skeleton-shimmer h-44 rounded-[6px]" />
          </div>
          <div className="skeleton-shimmer h-80 rounded-[6px] lg:col-span-5" />
        </div>
      </div>
    )
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:px-10">
        <EmptyState
          icon={<Lock className="h-5 w-5" strokeWidth={1.6} />}
          title="No hay productos en tu bolsa"
          description="Agrega productos antes de proceder al checkout."
          action={
            <Link to="/catalog">
              <Button>Ir al catálogo</Button>
            </Link>
          }
        />
      </div>
    )
  }

  const grandTotal = cart.estimated_total + shippingTotal

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-10">
      <Link
        to="/cart"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Volver a la bolsa
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
            Checkout seguro
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-ink sm:text-4xl">
            Finalizar compra
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-forest">
          <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
          Transacción protegida
        </span>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Left: 3 Structured Sections */}
        <div className="space-y-8 lg:col-span-7">
          {/* 1. Shipping Address */}
          <section className="rounded-[6px] border border-line bg-surface p-6">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-ink font-mono text-xs text-surface">
                  1
                </span>
                <h2 className="font-editorial text-xl font-normal text-ink">Dirección de envío</h2>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAddressModalOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Nueva
              </Button>
            </div>

            {loadingAddresses ? (
              <div className="mt-4 skeleton-shimmer h-20 rounded" />
            ) : addresses.length === 0 ? (
              <div className="mt-4 rounded-[4px] border border-dashed border-line-strong p-5 text-center">
                <MapPin className="mx-auto h-5 w-5 text-ink-subtle" />
                <p className="mt-2 text-sm text-ink-muted">
                  Aún no tienes direcciones guardadas.
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3"
                  onClick={() => setAddressModalOpen(true)}
                >
                  Registrar dirección
                </Button>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {addresses.map((addr) => {
                  const active = selectedAddressId === addr.id
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`flex flex-col rounded-[4px] border p-4 text-left transition-colors ${
                        active
                          ? 'border-ink bg-canvas ring-1 ring-ink'
                          : 'border-line bg-surface hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-ink">
                          {addr.street} {addr.ext_num}
                          {addr.int_num ? `, ${addr.int_num}` : ''}
                        </span>
                        {active && <Check className="h-4 w-4 shrink-0 text-terracotta" />}
                      </div>
                      <span className="mt-1 text-xs text-ink-muted">
                        {addr.city}, {addr.state} · CP {addr.postal_code}
                      </span>
                      {addr.comments && (
                        <span className="mt-1.5 line-clamp-1 text-[11px] text-ink-subtle">
                          {addr.comments}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* 2. Multi-Seller Shipping Options */}
          <section className="rounded-[6px] border border-line bg-surface p-6">
            <div className="flex items-center gap-2.5 border-b border-line pb-4">
              <span className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-ink font-mono text-xs text-surface">
                2
              </span>
              <h2 className="font-editorial text-xl font-normal text-ink">
                Opciones de envío por vendedor
              </h2>
            </div>

            {!selectedAddressId ? (
              <p className="mt-4 text-sm text-ink-muted">
                Selecciona una dirección de envío para cotizar las paqueterías disponibles.
              </p>
            ) : loadingShipping ? (
              <div className="mt-4 space-y-3">
                <div className="skeleton-shimmer h-16 rounded" />
                <div className="skeleton-shimmer h-16 rounded" />
              </div>
            ) : shippingError ? (
              <div className="mt-4">
                <ErrorState
                  message={
                    shippingErrObj instanceof ApiError
                      ? shippingErrObj.message
                      : 'No pudimos cotizar el envío para esta dirección.'
                  }
                  onRetry={() => void refetchShipping()}
                />
              </div>
            ) : shippingQuotes.length === 0 ? (
              <p className="mt-4 text-sm text-ink-muted">
                No hay opciones de envío disponibles para los productos actuales.
              </p>
            ) : (
              <div className="mt-5 space-y-6">
                {shippingQuotes.map((quote) => (
                  <div key={quote.seller_id} className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-ink-muted uppercase">
                      <Store className="h-3.5 w-3.5 text-forest" />
                      <span>Envío del vendedor #{quote.seller_id}</span>
                    </div>
                    <div className="grid gap-2.5">
                      {quote.methods.length === 0 ? (
                        <p className="rounded-[4px] border border-dashed border-line-strong bg-canvas px-4 py-3 text-xs text-ink-muted">
                          No hay métodos de envío disponibles todavía para este vendedor.
                        </p>
                      ) : (
                        quote.methods.map((method) => {
                          const selected =
                            shippingBySeller[quote.seller_id] === method.shipping_method_id
                          return (
                            <button
                              key={method.shipping_method_id}
                              type="button"
                              onClick={() =>
                                setShippingBySeller((prev) => ({
                                  ...prev,
                                  [quote.seller_id]: method.shipping_method_id,
                                }))
                              }
                              className={`flex items-center justify-between gap-4 rounded-[4px] border px-4 py-3 text-left transition-colors ${
                                selected
                                  ? 'border-ink bg-canvas ring-1 ring-ink'
                                  : 'border-line bg-surface hover:border-line-strong'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <Truck className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
                                <div>
                                  <p className="text-sm font-medium text-ink">
                                    {method.name}{' '}
                                    <span className="font-normal text-ink-muted">
                                      · {method.carrier}
                                    </span>
                                  </p>
                                  <p className="text-xs text-ink-subtle">
                                    Entrega estimada en {method.estimated_days}{' '}
                                    {method.estimated_days === 1 ? 'día hábil' : 'días hábiles'}
                                  </p>
                                </div>
                              </div>
                              <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                                {method.cost === 0 ? 'Gratis' : formatCurrency(method.cost)}
                              </span>
                            </button>
                          )
                        })
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Payment Method */}
          <section className="rounded-[6px] border border-line bg-surface p-6">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-ink font-mono text-xs text-surface">
                  3
                </span>
                <h2 className="font-editorial text-xl font-normal text-ink">Método de pago</h2>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPaymentModalOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar
              </Button>
            </div>

            {loadingPayments ? (
              <div className="mt-4 skeleton-shimmer h-20 rounded" />
            ) : paymentsError ? (
              <div className="mt-4">
                <ErrorState
                  title="Error al cargar métodos de pago"
                  message={
                    paymentsErrObj instanceof ApiError
                      ? paymentsErrObj.message
                      : 'No pudimos consultar tus métodos de pago.'
                  }
                  onRetry={() => void refetchPayments()}
                />
              </div>
            ) : paymentMethods.length === 0 ? (
              <div className="mt-4 rounded-[4px] border border-dashed border-line-strong p-5 text-center">
                <CreditCard className="mx-auto h-5 w-5 text-ink-subtle" />
                <p className="mt-2 text-sm text-ink-muted">
                  Registra un método de pago para confirmar tu orden.
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3"
                  onClick={() => setPaymentModalOpen(true)}
                >
                  Agregar método de pago
                </Button>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {paymentMethods.map((pm) => {
                  const active = selectedPaymentId === pm.id
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setSelectedPaymentId(pm.id)}
                      className={`flex flex-col rounded-[4px] border p-4 text-left transition-colors ${
                        active
                          ? 'border-ink bg-canvas ring-1 ring-ink'
                          : 'border-line bg-surface hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                          {pm.provider}
                        </span>
                        {active && <Check className="h-4 w-4 text-terracotta" />}
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-ink">
                        {pm.card_brand ?? pm.payment_type}
                        {pm.card_last_four ? ` •••• ${pm.card_last_four}` : ''}
                      </p>
                      {pm.exp_month && pm.exp_year && (
                        <span className="mt-1 font-mono text-[11px] text-ink-subtle">
                          Exp. {String(pm.exp_month).padStart(2, '0')}/{pm.exp_year}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Sticky Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-[6px] border border-line bg-surface p-6">
            <h2 className="font-editorial text-xl font-normal text-ink">Resumen del pedido</h2>

            <ul className="mt-5 max-h-64 divide-y divide-line overflow-y-auto border-y border-line">
              {cart.items.map((item) => (
                <li key={item.item_id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{item.product_name}</p>
                    <p className="text-xs text-ink-subtle">
                      Cant. {item.quantity} · {formatCurrency(item.final_unit_price)} c/u
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-medium text-ink tabular-nums">
                    {formatCurrency(item.subtotal)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-5 space-y-2.5 border-b border-line pb-5 text-sm tabular-nums">
              <div className="flex justify-between text-ink-muted">
                <dt>Subtotal</dt>
                <dd className="text-ink">{formatCurrency(cart.subtotal)}</dd>
              </div>
              {cart.discount_total > 0 && (
                <div className="flex justify-between text-terracotta">
                  <dt>Descuentos</dt>
                  <dd>-{formatCurrency(cart.discount_total)}</dd>
                </div>
              )}
              <div className="flex justify-between text-ink-muted">
                <dt>Envío ({shippingQuotes.length} {shippingQuotes.length === 1 ? 'vendedor' : 'vendedores'})</dt>
                <dd className="text-ink">{formatCurrency(shippingTotal)}</dd>
              </div>
            </dl>

            <div className="mt-5 flex items-baseline justify-between tabular-nums">
              <span className="text-sm font-semibold text-ink">Total a pagar</span>
              <span className="text-2xl font-semibold text-ink">{formatCurrency(grandTotal)}</span>
            </div>

            <Button
              type="button"
              size="lg"
              variant="secondary"
              fullWidth
              className="mt-6"
              disabled={!canSubmit}
              loading={checkoutMutation.isPending}
              onClick={handleCheckout}
            >
              Confirmar y pagar
            </Button>

            <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-subtle">
              Al confirmar, se validará el inventario disponible y se generará un envío
              independiente por cada vendedor.
            </p>
          </div>
        </aside>
      </div>

      <AddressFormModal
        open={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        onCreated={(addr) => setSelectedAddressId(addr.id)}
      />

      <PaymentMethodFormModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        addresses={addresses}
        onCreated={(pm) => setSelectedPaymentId(pm.id)}
      />
    </div>
  )
}
