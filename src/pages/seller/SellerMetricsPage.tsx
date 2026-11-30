import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  BarChart3,
  Box,
  CheckCircle2,
  Layers,
  Percent,
  RefreshCw,
  Truck,
  Warehouse,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { catalogApi, sellerApi } from '@/api/services'
import {
  Button,
  EmptyState,
  ErrorState,
  StatusBadge,
} from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import {
  flattenCategories,
  formatCurrency,
  SHIPMENT_STATUS_META,
} from '@/lib/format'
import type { ShipmentStatus } from '@/types/api'

const SHIPMENT_ORDER: ShipmentStatus[] = [
  'PREPARING',
  'SHIPPED',
  'IN_TRANSIT',
  'DELIVERED',
  'CANCELLED',
]

const STATUS_BAR_COLORS: Record<ShipmentStatus, string> = {
  PREPARING: 'bg-[#D99B26]',
  SHIPPED: 'bg-[#2E6B5E]',
  IN_TRANSIT: 'bg-forest',
  DELIVERED: 'bg-success',
  CANCELLED: 'bg-danger',
}

export function SellerMetricsPage() {
  const { user } = useAuth()
  const sellerId = user?.seller_info?.seller_id

  const productsQuery = useQuery({
    queryKey: ['products', { page: 1, limit: 100 }],
    queryFn: () => catalogApi.getProducts({ page: 1, limit: 100 }),
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
    staleTime: 5 * 60_000,
  })

  const shipmentsQuery = useQuery({
    queryKey: ['seller', 'shipments'],
    queryFn: sellerApi.getShipments,
  })

  const warehousesQuery = useQuery({
    queryKey: ['seller', 'warehouses'],
    queryFn: sellerApi.getWarehouses,
  })

  const categoryMap = useMemo(
    () =>
      new Map(
        flattenCategories(categoriesQuery.data ?? []).map((c) => [c.category_id, c.name])
      ),
    [categoriesQuery.data]
  )

  const metrics = useMemo(() => {
    const allProducts = productsQuery.data?.data ?? []
    const myProducts = allProducts.filter(
      (p) => sellerId !== undefined && p.seller_id === sellerId
    )
    const shipments = shipmentsQuery.data ?? []
    const warehouses = warehousesQuery.data ?? []

    // Catalog & Inventory real metrics
    const totalProducts = myProducts.length
    const activeProducts = myProducts.filter((p) => p.status === 'ACTIVE').length
    const outOfStockProducts = myProducts.filter(
      (p) => p.status === 'OUT_OF_STOCK' || p.stock_available <= 0
    ).length
    const totalUnits = myProducts.reduce((sum, p) => sum + p.stock_available, 0)
    const inventoryValue = myProducts.reduce(
      (sum, p) => sum + p.final_price * p.stock_available,
      0
    )
    const avgPrice =
      totalProducts > 0
        ? myProducts.reduce((sum, p) => sum + p.final_price, 0) / totalProducts
        : 0
    const discountedProducts = myProducts.filter(
      (p) => Boolean(p.active_discount) || p.final_price < p.base_price
    )

    // Category distribution
    const categoryBuckets = new Map<
      string,
      { id: string; name: string; count: number; units: number; value: number }
    >()
    for (const p of myProducts) {
      const existing = categoryBuckets.get(p.category_id) ?? {
        id: p.category_id,
        name: categoryMap.get(p.category_id) ?? p.category_id,
        count: 0,
        units: 0,
        value: 0,
      }
      existing.count += 1
      existing.units += p.stock_available
      existing.value += p.final_price * p.stock_available
      categoryBuckets.set(p.category_id, existing)
    }
    const categoriesBreakdown = Array.from(categoryBuckets.values()).sort(
      (a, b) => b.value - a.value
    )

    // Low stock radar
    const lowStockItems = [...myProducts]
      .filter((p) => p.stock_available <= 5)
      .sort((a, b) => a.stock_available - b.stock_available)

    // Logistics & Shipments real metrics
    const totalShipments = shipments.length
    const statusCounts: Record<ShipmentStatus, number> = {
      PREPARING: 0,
      SHIPPED: 0,
      IN_TRANSIT: 0,
      DELIVERED: 0,
      CANCELLED: 0,
    }
    let totalShippingManaged = 0
    let withTrackingCount = 0
    const carrierBuckets = new Map<string, { carrier: string; count: number; totalCost: number }>()

    for (const s of shipments) {
      if (s.status in statusCounts) {
        statusCounts[s.status] += 1
      }
      if (s.status !== 'CANCELLED') {
        totalShippingManaged += Number(s.shipping_cost ?? 0)
      }
      if (s.tracking_number) {
        withTrackingCount += 1
      }
      const carrierName = s.carrier?.trim() || 'Sin paquetería'
      const cBucket = carrierBuckets.get(carrierName) ?? {
        carrier: carrierName,
        count: 0,
        totalCost: 0,
      }
      cBucket.count += 1
      cBucket.totalCost += Number(s.shipping_cost ?? 0)
      carrierBuckets.set(carrierName, cBucket)
    }

    const nonCancelledShipments = totalShipments - statusCounts.CANCELLED
    const deliveryRate =
      nonCancelledShipments > 0
        ? Math.round((statusCounts.DELIVERED / nonCancelledShipments) * 100)
        : 0
    const trackingCoverage =
      totalShipments > 0 ? Math.round((withTrackingCount / totalShipments) * 100) : 0

    return {
      totalProducts,
      activeProducts,
      outOfStockProducts,
      totalUnits,
      inventoryValue,
      avgPrice,
      discountedCount: discountedProducts.length,
      categoriesBreakdown,
      lowStockItems,
      totalShipments,
      statusCounts,
      deliveryRate,
      trackingCoverage,
      totalShippingManaged,
      carriersBreakdown: Array.from(carrierBuckets.values()).sort((a, b) => b.count - a.count),
      warehousesCount: warehouses.length,
    }
  }, [productsQuery.data, shipmentsQuery.data, warehousesQuery.data, sellerId, categoryMap])

  const isLoading =
    productsQuery.isLoading || shipmentsQuery.isLoading || warehousesQuery.isLoading
  const hasError = productsQuery.isError && shipmentsQuery.isError

  const handleRefreshAll = () => {
    void productsQuery.refetch()
    void shipmentsQuery.refetch()
    void warehousesQuery.refetch()
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
            Analítica en tiempo real
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-ink">
            Métricas del negocio
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            Actualizado en tiempo real con tu catálogo, inventario, almacenes y envíos.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefreshAll}
          loading={productsQuery.isFetching || shipmentsQuery.isFetching}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Actualizar datos
        </Button>
      </div>

      {/* Partial errors banner if one service timed out */}
      {shipmentsQuery.isError && !hasError && (
        <ErrorState
          title="No pudimos cargar las métricas de envíos"
          message={
            shipmentsQuery.error instanceof ApiError
              ? shipmentsQuery.error.message
              : 'Ocurrió un error al consultar tus envíos.'
          }
          onRetry={() => void shipmentsQuery.refetch()}
        />
      )}

      {hasError ? (
        <ErrorState
          title="No pudimos cargar las métricas del vendedor"
          message={
            productsQuery.error instanceof ApiError
              ? productsQuery.error.message
              : 'Verifica tu conexión e intenta nuevamente.'
          }
          onRetry={handleRefreshAll}
        />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-28 rounded-[6px]" />
          ))}
        </div>
      ) : (
        <>
          {/* Primary KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[6px] border border-line bg-surface p-5">
              <div className="flex items-center justify-between text-ink-subtle">
                <span className="text-[11px] font-medium uppercase tracking-wider">
                  Valor de inventario
                </span>
                <Layers className="h-4 w-4 text-forest" strokeWidth={1.6} />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-ink tabular-nums">
                {formatCurrency(metrics.inventoryValue)}
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                {metrics.totalUnits} unidades · Precio prom. {formatCurrency(metrics.avgPrice)}
              </p>
            </div>

            <div className="rounded-[6px] border border-line bg-surface p-5">
              <div className="flex items-center justify-between text-ink-subtle">
                <span className="text-[11px] font-medium uppercase tracking-wider">
                  Catálogo publicado
                </span>
                <Box className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-ink tabular-nums">
                {metrics.totalProducts}
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                {metrics.activeProducts} activos · {metrics.outOfStockProducts} agotados
              </p>
            </div>

            <div className="rounded-[6px] border border-line bg-surface p-5">
              <div className="flex items-center justify-between text-ink-subtle">
                <span className="text-[11px] font-medium uppercase tracking-wider">
                  Envíos gestionados
                </span>
                <Truck className="h-4 w-4 text-terracotta" strokeWidth={1.6} />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-ink tabular-nums">
                {metrics.totalShipments}
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                {metrics.statusCounts.DELIVERED} entregados · {metrics.deliveryRate}% cumplimiento
              </p>
            </div>

            <div className="rounded-[6px] border border-line bg-surface p-5">
              <div className="flex items-center justify-between text-ink-subtle">
                <span className="text-[11px] font-medium uppercase tracking-wider">
                  Volumen en envíos
                </span>
                <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={1.6} />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-ink tabular-nums">
                {formatCurrency(metrics.totalShippingManaged)}
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                {metrics.trackingCoverage}% con guía · {metrics.warehousesCount}{' '}
                {metrics.warehousesCount === 1 ? 'almacén' : 'almacenes'}
              </p>
            </div>
          </div>

          {/* Two-Column Breakdown: Logistics + Catalog by Category */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Logistics Breakdown */}
            <section className="rounded-[6px] border border-line bg-surface p-6 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <h2 className="font-editorial text-xl font-normal text-ink">
                    Estado de envíos
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Distribución real de órdenes despachadas desde tus almacenes
                  </p>
                </div>
                <Link
                  to="/seller/shipments"
                  className="text-xs font-medium text-terracotta hover:underline"
                >
                  Ver envíos →
                </Link>
              </div>

              {metrics.totalShipments === 0 ? (
                <div className="mt-6">
                  <EmptyState
                    icon={<Truck className="h-5 w-5" />}
                    title="Sin envíos registrados todavía"
                    description="En cuanto los compradores completen órdenes con tus productos, verás aquí la distribución por estado y paquetería."
                    className="py-8"
                  />
                </div>
              ) : (
                <div className="mt-5 space-y-5">
                  {/* Stacked proportionality bar */}
                  <div className="flex h-3 w-full overflow-hidden rounded-[3px] bg-stone">
                    {SHIPMENT_ORDER.map((status) => {
                      const count = metrics.statusCounts[status]
                      if (count === 0) return null
                      const pct = (count / metrics.totalShipments) * 100
                      return (
                        <div
                          key={status}
                          style={{ width: `${pct}%` }}
                          className={STATUS_BAR_COLORS[status]}
                          title={`${SHIPMENT_STATUS_META[status].label}: ${count}`}
                        />
                      )
                    })}
                  </div>

                  {/* Status list */}
                  <div className="divide-y divide-line border-y border-line">
                    {SHIPMENT_ORDER.map((status) => {
                      const count = metrics.statusCounts[status]
                      const pct = Math.round((count / metrics.totalShipments) * 100)
                      const meta = SHIPMENT_STATUS_META[status]
                      return (
                        <div
                          key={status}
                          className="flex items-center justify-between py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`h-2.5 w-2.5 rounded-[2px] ${STATUS_BAR_COLORS[status]}`}
                            />
                            <span className="font-medium text-ink">{meta.label}</span>
                          </div>
                          <div className="flex items-center gap-3 font-mono tabular-nums">
                            <span className="text-ink-subtle">{pct}%</span>
                            <span className="w-8 text-right font-semibold text-ink">{count}</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* Carrier breakdown */}
                  {metrics.carriersBreakdown.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                        Por paquetería
                      </p>
                      <div className="mt-2.5 space-y-2">
                        {metrics.carriersBreakdown.map((c) => (
                          <div
                            key={c.carrier}
                            className="flex items-center justify-between rounded-[4px] bg-canvas px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-ink">{c.carrier}</span>
                            <span className="font-mono text-ink-muted tabular-nums">
                              {c.count} {c.count === 1 ? 'envío' : 'envíos'} ·{' '}
                              {formatCurrency(c.totalCost)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Inventory Value by Category */}
            <section className="rounded-[6px] border border-line bg-surface p-6 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <h2 className="font-editorial text-xl font-normal text-ink">
                    Inventario por categoría
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Valor y unidades disponibles por departamento
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                  <Percent className="h-3.5 w-3.5 text-terracotta" />
                  <span>{metrics.discountedCount} en promoción</span>
                </div>
              </div>

              {metrics.categoriesBreakdown.length === 0 ? (
                <div className="mt-6">
                  <EmptyState
                    icon={<BarChart3 className="h-5 w-5" />}
                    title="Aún no tienes productos en catálogo"
                    description="Publica productos para ver el valor de tu inventario y su distribución por categoría."
                    action={
                      <Link to="/seller/products/new">
                        <Button size="sm" variant="secondary">
                          Publicar producto
                        </Button>
                      </Link>
                    }
                    className="py-8"
                  />
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {metrics.categoriesBreakdown.map((cat) => {
                    const maxVal = metrics.categoriesBreakdown[0]?.value || 1
                    const widthPct = Math.max(6, Math.round((cat.value / maxVal) * 100))
                    return (
                      <div key={cat.id} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-ink">{cat.name}</span>
                          <span className="shrink-0 font-mono text-ink-muted tabular-nums">
                            {formatCurrency(cat.value)} ({cat.units} u.)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-[2px] bg-stone">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-[2px] bg-forest"
                          />
                        </div>
                        <p className="text-[11px] text-ink-subtle">
                          {cat.count} {cat.count === 1 ? 'producto' : 'productos'}
                        </p>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </div>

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
                Gestionar productos →
              </Link>
            </div>

            {metrics.lowStockItems.length === 0 ? (
              <div className="flex items-center justify-between px-6 py-5 text-xs text-ink-muted">
                <span>
                  {metrics.totalProducts === 0
                    ? 'Aún no hay productos publicados para monitorear.'
                    : 'Todos tus productos cuentan con más de 5 unidades disponibles.'}
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-forest">
                  <Warehouse className="h-3.5 w-3.5" />
                  {metrics.warehousesCount} {metrics.warehousesCount === 1 ? 'almacén' : 'almacenes'}
                </span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-canvas text-[11px] uppercase tracking-wider text-ink-subtle">
                    <tr>
                      <th className="px-6 py-3 font-medium">Producto</th>
                      <th className="px-6 py-3 font-medium">Precio vigente</th>
                      <th className="px-6 py-3 font-medium">Stock restante</th>
                      <th className="px-6 py-3 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {metrics.lowStockItems.map((p) => (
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
      )}
    </div>
  )
}
