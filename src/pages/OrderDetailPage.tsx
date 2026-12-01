import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, Copy, MessageSquare, Store, Truck } from 'lucide-react'
import { ApiError } from '@/api/client'
import { chatApi, ordersApi } from '@/api/services'
import { Button, ErrorState, StatusBadge } from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  ORDER_STATUS_META,
  SHIPMENT_STATUS_META,
} from '@/lib/format'

const TRACKING_STEPS = ['En preparación', 'Enviado', 'En tránsito', 'Entregado']

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()
  const justConfirmed = searchParams.get('confirmed') === '1'
  const numericId = Number(orderId)

  const startChatMutation = useMutation({
    mutationFn: ({ sellerId }: { sellerId: number }) =>
      chatApi.createOrGetConversation({
        seller_id: sellerId,
        order_id: numericId,
      }),
    onSuccess: (conv) => {
      navigate(`/messages?c=${encodeURIComponent(conv.public_id)}`)
    },
    onError: (err) => {
      toast.error(
        'No se pudo abrir el chat',
        err instanceof ApiError ? err.message : 'Intenta nuevamente.'
      )
    },
  })

  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['orders', numericId],
    queryFn: () => ordersApi.getOrderDetail(numericId),
    enabled: Number.isFinite(numericId) && numericId > 0,
    // Tras POST /checkout, logistics-order-worker crea los envíos vía EventBridge de forma asíncrona
    refetchInterval: (query) => {
      const data = query.state.data
      if (data && data.shipments.length === 0 && data.status !== 'CANCELLED') {
        return 3000
      }
      return false
    },
  })

  const copyTracking = (tracking: string) => {
    void navigator.clipboard.writeText(tracking)
    toast.success('Guía copiada', tracking)
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1100px] px-4 py-12 sm:px-6 lg:px-10">
        <div className="skeleton-shimmer h-9 w-56 rounded" />
        <div className="mt-8 space-y-5">
          <div className="skeleton-shimmer h-44 rounded-[6px]" />
          <div className="skeleton-shimmer h-44 rounded-[6px]" />
        </div>
      </div>
    )
  }

  if (isError || !order) {
    return (
      <div className="mx-auto max-w-[1100px] px-4 py-12 sm:px-6 lg:px-10">
        <ErrorState
          message={error instanceof ApiError ? error.message : 'No encontramos esta orden.'}
          onRetry={() => void refetch()}
        />
      </div>
    )
  }

  const orderStatus = ORDER_STATUS_META[order.status] ?? {
    label: order.status,
    tone: 'neutral' as const,
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 lg:px-10">
      <Link
        to="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Volver a mis pedidos
      </Link>

      {justConfirmed && (
        <div className="mt-6 flex items-start gap-3 rounded-[6px] border border-[#BFE0CE] bg-[#E9F4EE] p-4 text-sm text-success">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} />
          <div>
            <p className="font-semibold">¡Gracias por tu compra!</p>
            <p className="mt-0.5 text-xs text-success/90">
              Tu orden #{order.order_id} ha sido confirmada. Los vendedores ya recibieron la
              notificación para preparar tus envíos.
            </p>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-editorial text-3xl font-normal text-ink">
              Orden #{order.order_id}
            </h1>
            <StatusBadge label={orderStatus.label} tone={orderStatus.tone} />
          </div>
          <p className="mt-1 text-xs text-ink-subtle">
            Creada el {formatDateTime(order.created_at)}
          </p>
        </div>
        <p className="font-mono text-2xl font-semibold text-ink tabular-nums">
          {formatCurrency(order.total)}
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Left: Shipments Tracking + Items */}
        <div className="space-y-8 lg:col-span-8">
          {/* Shipments */}
          <section className="space-y-4">
            <h2 className="font-editorial text-xl font-normal text-ink">
              Seguimiento de envíos ({order.shipments.length})
            </h2>

            {order.shipments.length === 0 && (
              <div className="rounded-[6px] border border-line bg-surface p-5 text-sm text-ink-muted">
                <p className="font-medium text-ink">Generando envíos por vendedor...</p>
                <p className="mt-1 text-xs">
                  El sistema logístico está asignando los envíos de tu orden. Esta vista se
                  actualizará automáticamente en unos segundos.
                </p>
              </div>
            )}

            {order.shipments.map((shipment) => {
              const sMeta = SHIPMENT_STATUS_META[shipment.status] ?? {
                label: shipment.status,
                step: 1,
                tone: 'neutral' as const,
              }
              return (
                <div
                  key={shipment.id}
                  className="rounded-[6px] border border-line bg-surface p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Store className="h-4 w-4 text-forest" strokeWidth={1.6} />
                        <span className="text-sm font-semibold text-ink">
                          Envío #{shipment.id} · Vendedor #{shipment.seller_id}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">
                        Paquetería: <strong className="text-ink">{shipment.carrier ?? 'Por asignar'}</strong> · Costo:{' '}
                        <span className="font-mono">{formatCurrency(shipment.shipping_cost)}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <StatusBadge label={sMeta.label} tone={sMeta.tone} />
                      {user?.seller_info?.seller_id !== shipment.seller_id && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          loading={startChatMutation.isPending}
                          onClick={() => startChatMutation.mutate({ sellerId: shipment.seller_id })}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Escribir al vendedor
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Stepper */}
                  {shipment.status !== 'CANCELLED' && (
                    <div className="mt-5 grid grid-cols-4 gap-2">
                      {TRACKING_STEPS.map((label, idx) => {
                        const reached = idx + 1 <= sMeta.step
                        return (
                          <div key={label} className="space-y-1.5">
                            <div
                              className={`h-1.5 w-full rounded-[2px] ${
                                reached ? 'bg-forest' : 'bg-line'
                              }`}
                            />
                            <p
                              className={`text-[11px] ${
                                reached ? 'font-medium text-ink' : 'text-ink-subtle'
                              }`}
                            >
                              {label}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Tracking & Dates */}
                  <div className="mt-5 grid gap-3 border-t border-line pt-4 text-xs sm:grid-cols-3">
                    <div>
                      <span className="text-ink-subtle">Número de guía</span>
                      {shipment.tracking_number ? (
                        <button
                          type="button"
                          onClick={() => copyTracking(shipment.tracking_number!)}
                          className="mt-0.5 flex items-center gap-1.5 font-mono font-medium text-ink hover:text-terracotta"
                        >
                          <span className="truncate">{shipment.tracking_number}</span>
                          <Copy className="h-3 w-3 shrink-0" />
                        </button>
                      ) : (
                        <p className="mt-0.5 text-ink-muted">Pendiente de guía</p>
                      )}
                    </div>
                    <div>
                      <span className="text-ink-subtle">Fecha de envío</span>
                      <p className="mt-0.5 font-medium text-ink">
                        {formatDate(shipment.shipped_at)}
                      </p>
                    </div>
                    <div>
                      <span className="text-ink-subtle">
                        {shipment.delivered_at ? 'Entregado el' : 'Entrega estimada'}
                      </span>
                      <p className="mt-0.5 font-medium text-ink">
                        {formatDate(shipment.delivered_at ?? shipment.estimated_delivered_at)}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </section>

          {/* Items */}
          <section>
            <h2 className="font-editorial text-xl font-normal text-ink">
              Artículos ({order.items.length})
            </h2>
            <div className="mt-4 divide-y divide-line rounded-[6px] border border-line bg-surface">
              {order.items.map((item, idx) => (
                <div
                  key={item.order_item_id ?? idx}
                  className="flex items-start justify-between gap-4 p-4"
                >
                  <div>
                    {item.product_public_id ? (
                      <Link
                        to={`/products/${item.product_public_id}`}
                        className="text-sm font-medium text-ink hover:text-terracotta"
                      >
                        {item.product_name ?? 'Producto'}
                      </Link>
                    ) : (
                      <p className="text-sm font-medium text-ink">
                        {item.product_name ?? 'Producto'}
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-ink-subtle">
                      Cantidad: {item.quantity ?? 1} · Precio unitario:{' '}
                      {formatCurrency(item.unit_price)}
                    </p>
                    {item.selected_attributes &&
                      Object.keys(item.selected_attributes).length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {Object.entries(item.selected_attributes).map(([k, v]) => (
                            <span
                              key={k}
                              className="rounded-[2px] border border-line bg-canvas px-2 py-0.5 text-[11px] text-ink-muted"
                            >
                              {k}: {v}
                            </span>
                          ))}
                        </div>
                      )}
                  </div>
                  <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                    {formatCurrency(
                      item.final_price ?? (item.unit_price ?? 0) * (item.quantity ?? 1)
                    )}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Financial Summary */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 rounded-[6px] border border-line bg-surface p-6">
            <h2 className="font-editorial text-xl font-normal text-ink">Desglose</h2>
            <dl className="mt-4 space-y-2.5 border-b border-line pb-4 text-sm tabular-nums">
              <div className="flex justify-between text-ink-muted">
                <dt>Subtotal</dt>
                <dd className="text-ink">{formatCurrency(order.subtotal)}</dd>
              </div>
              {order.discount_total > 0 && (
                <div className="flex justify-between text-terracotta">
                  <dt>Descuentos</dt>
                  <dd>-{formatCurrency(order.discount_total)}</dd>
                </div>
              )}
              <div className="flex justify-between text-ink-muted">
                <dt>Envío total</dt>
                <dd className="text-ink">{formatCurrency(order.shipping_total)}</dd>
              </div>
            </dl>
            <div className="mt-4 flex items-baseline justify-between tabular-nums">
              <span className="text-sm font-semibold text-ink">Total pagado</span>
              <span className="text-xl font-semibold text-ink">
                {formatCurrency(order.total)}
              </span>
            </div>
            <div className="mt-5 flex items-center gap-2 rounded-[4px] bg-canvas px-3 py-2.5 text-xs text-ink-muted">
              <Truck className="h-4 w-4 shrink-0 text-forest" strokeWidth={1.6} />
              <span>Cada vendedor actualiza su guía conforme despacha el paquete.</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
