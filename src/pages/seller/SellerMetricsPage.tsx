import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Box,
  DollarSign,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { catalogApi, sellerApi } from '@/api/services'
import { Button, ErrorState, StatusBadge } from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { formatCurrency, formatDateTime } from '@/lib/format'

export function SellerMetricsPage() {
  const { user } = useAuth()
  const sellerId = user?.seller_info?.seller_id

  const metricsQuery = useQuery({
    queryKey: ['seller', 'metrics'],
    queryFn: sellerApi.getMetrics,
  })

  const productsQuery = useQuery({
    queryKey: ['products', { page: 1, limit: 100 }],
    queryFn: () => catalogApi.getProducts({ page: 1, limit: 100 }),
  })

  const lowStockItems = useMemo(() => {
    const all = productsQuery.data?.data ?? []
    return all
      .filter((p) => sellerId !== undefined && p.seller_id === sellerId && p.stock_available <= 5)
      .sort((a, b) => a.stock_available - b.stock_available)
  }, [productsQuery.data, sellerId])

  const metrics = metricsQuery.data
  const totalShipments = metrics
    ? metrics.shipments.preparing + metrics.shipments.shipped + metrics.shipments.delivered
    : 0
  const deliveryRate =
    totalShipments > 0 && metrics
      ? Math.round((metrics.shipments.delivered / totalShipments) * 100)
      : 0
  const avgTicket =
    metrics && metrics.total_orders > 0 ? metrics.total_revenue / metrics.total_orders : 0

  const handleRefresh = () => {
    void metricsQuery.refetch()
    void productsQuery.refetch()
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
            Rendimiento comercial
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-ink">
            Métricas del negocio
          </h1>
          {metrics?.updated_at && (
            <p className="mt-1 text-xs text-ink-subtle">
              Última actualización: {formatDateTime(metrics.updated_at)}
            </p>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          loading={metricsQuery.isFetching}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Actualizar
        </Button>
      </div>

      {metricsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-28 rounded-[6px]" />
          ))}
        </div>
      ) : metricsQuery.isError ? (
        <ErrorState
          title="No pudimos cargar tus métricas"
          message={
            metricsQuery.error instanceof ApiError
              ? metricsQuery.error.message
              : 'Intenta nuevamente en unos segundos.'
          }
          onRetry={handleRefresh}
        />
      ) : metrics ? (
        <>
          {/* Primary KPIs from GET /sellers/me/metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[6px] border border-line bg-surface p-5">
              <div className="flex items-center justify-between text-ink-subtle">
                <span className="text-[11px] font-medium uppercase tracking-wider">
                  Ingresos totales
                </span>
                <DollarSign className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-ink tabular-nums">
                {formatCurrency(metrics.total_revenue)}
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                Ticket promedio: {formatCurrency(avgTicket)}
              </p>
            </div>

            <div className="rounded-[6px] border border-line bg-surface p-5">
              <div className="flex items-center justify-between text-ink-subtle">
                <span className="text-[11px] font-medium uppercase tracking-wider">
                  Órdenes recibidas
                </span>
                <ShoppingBag className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-ink tabular-nums">
                {metrics.total_orders}
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                {metrics.total_units_sold}{' '}
                {metrics.total_units_sold === 1 ? 'unidad vendida' : 'unidades vendidas'}
              </p>
            </div>

            <div className="rounded-[6px] border border-line bg-surface p-5">
              <div className="flex items-center justify-between text-ink-subtle">
                <span className="text-[11px] font-medium uppercase tracking-wider">
                  Productos publicados
                </span>
                <Box className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-ink tabular-nums">
                {metrics.total_products}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                <Link to="/seller/products" className="hover:text-ink hover:underline">
                  Ver catálogo →
                </Link>
              </p>
            </div>

            <div className="rounded-[6px] border border-line bg-surface p-5">
              <div className="flex items-center justify-between text-ink-subtle">
                <span className="text-[11px] font-medium uppercase tracking-wider">
                  Cumplimiento logístico
                </span>
                <Truck className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-ink tabular-nums">
                {deliveryRate}%
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                {metrics.shipments.delivered} de {totalShipments} entregados
              </p>
            </div>
          </div>

          {/* Shipments Pipeline Breakdown */}
          <section className="rounded-[6px] border border-line bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
              <div>
                <h2 className="font-editorial text-xl font-normal text-ink">
                  Resumen de envíos
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Estado actual de los envíos generados por tus ventas
                </p>
              </div>
              <Link
                to="/seller/shipments"
                className="text-xs font-medium text-ink-muted hover:text-terracotta"
              >
                Gestionar envíos →
              </Link>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div className="rounded-[4px] border border-line bg-canvas p-4">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>En preparación</span>
                  <Package className="h-3.5 w-3.5 text-ink-subtle" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-ink tabular-nums">
                  {metrics.shipments.preparing}
                </p>
                <p className="mt-1 text-[11px] text-ink-subtle">Pendientes de despachar</p>
              </div>

              <div className="rounded-[4px] border border-line bg-canvas p-4">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Enviados / en ruta</span>
                  <Truck className="h-3.5 w-3.5 text-ink-subtle" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-ink tabular-nums">
                  {metrics.shipments.shipped}
                </p>
                <p className="mt-1 text-[11px] text-ink-subtle">Con guía activa</p>
              </div>

              <div className="rounded-[4px] border border-line bg-canvas p-4">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Entregados</span>
                  <StatusBadge label={`${deliveryRate}%`} tone="success" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-ink tabular-nums">
                  {metrics.shipments.delivered}
                </p>
                <p className="mt-1 text-[11px] text-ink-subtle">Completados exitosamente</p>
              </div>
            </div>
          </section>

          {/* Low Stock Radar */}
          <section className="rounded-[6px] border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning" strokeWidth={1.7} />
                <h2 className="font-editorial text-xl font-normal text-ink">
                  Productos con stock bajo o agotado
                </h2>
              </div>
              <Link
                to="/seller/products"
                className="text-xs font-medium text-ink-muted hover:text-terracotta"
              >
                Administrar catálogo →
              </Link>
            </div>

            {lowStockItems.length === 0 ? (
              <p className="px-6 py-5 text-xs text-ink-muted">
                No tienes productos en alerta de inventario en este momento.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-canvas text-[11px] uppercase tracking-wider text-ink-subtle">
                    <tr>
                      <th className="px-6 py-3 font-medium">Producto</th>
                      <th className="px-6 py-3 font-medium">Precio vigente</th>
                      <th className="px-6 py-3 font-medium">Stock</th>
                      <th className="px-6 py-3 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {lowStockItems.map((p) => (
                      <tr key={p.public_id} className="hover:bg-canvas/50">
                        <td className="px-6 py-3.5 font-medium text-ink">
                          <Link
                            to={`/products/${p.public_id}`}
                            className="hover:text-terracotta"
                          >
                            {p.name}
                          </Link>
                        </td>
                        <td className="px-6 py-3.5 font-mono text-xs tabular-nums">
                          {formatCurrency(p.final_price)}
                        </td>
                        <td className="px-6 py-3.5 font-mono text-xs font-semibold tabular-nums">
                          {p.stock_available} u.
                        </td>
                        <td className="px-6 py-3.5">
                          <StatusBadge
                            label={p.stock_available <= 0 ? 'Agotado' : 'Stock bajo'}
                            tone={p.stock_available <= 0 ? 'danger' : 'warning'}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
