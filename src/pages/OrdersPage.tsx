import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ChevronLeft, ChevronRight, Package, Truck } from 'lucide-react'
import { ApiError } from '@/api/client'
import { ordersApi } from '@/api/services'
import {
  Button,
  EmptyState,
  ErrorState,
  StatusBadge,
} from '@/components/ui/Primitives'
import { formatCurrency, formatDateTime, ORDER_STATUS_META } from '@/lib/format'

export function OrdersPage() {
  const [page, setPage] = useState(1)

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['orders', page],
    queryFn: () => ordersApi.getOrders(page, 10),
  })

  const orders = data?.data ?? []
  const meta = data?.meta

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 lg:px-10">
      <div className="border-b border-line pb-5">
        <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
          Historial de compras
        </p>
        <h1 className="mt-1 font-editorial text-3xl font-normal text-ink sm:text-4xl">
          Mis pedidos y envíos
        </h1>
      </div>

      <div className="mt-8">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton-shimmer h-28 rounded-[6px]" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            message={error instanceof ApiError ? error.message : 'No pudimos cargar tus órdenes.'}
            onRetry={() => void refetch()}
          />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={<Package className="h-5 w-5" strokeWidth={1.6} />}
            title="Aún no tienes pedidos"
            description="Cuando realices tu primera compra en SOLERA podrás consultar el resumen y el rastreo de cada envío aquí."
            action={
              <Link to="/catalog">
                <Button>Explorar catálogo</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const statusInfo = ORDER_STATUS_META[order.status] ?? {
                label: order.status,
                tone: 'neutral' as const,
              }
              return (
                <Link
                  key={order.order_id}
                  to={`/orders/${order.order_id}`}
                  className="group block rounded-[6px] border border-line bg-surface p-5 transition-colors hover:border-ink"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-semibold text-ink">
                          Orden #{order.order_id}
                        </span>
                        <StatusBadge label={statusInfo.label} tone={statusInfo.tone} />
                      </div>
                      <p className="mt-1 text-xs text-ink-subtle">
                        Realizada el {formatDateTime(order.created_at)}
                      </p>
                    </div>

                    <div className="text-right tabular-nums">
                      <p className="text-base font-semibold text-ink">
                        {formatCurrency(order.total)}
                      </p>
                      <p className="text-xs text-ink-subtle">
                        {order.items.length} {order.items.length === 1 ? 'artículo' : 'artículos'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-ink-muted">
                      <Truck className="h-3.5 w-3.5 text-forest" strokeWidth={1.6} />
                      {order.shipments.length}{' '}
                      {order.shipments.length === 1 ? 'envío asignado' : 'envíos por vendedor'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-ink group-hover:text-terracotta">
                      Ver detalle y rastreo
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              )
            })}

            {meta && meta.total_pages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-xs text-ink-muted tabular-nums">
                  Página {meta.page} de {meta.total_pages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" /> Anterior
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= meta.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Siguiente <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
