import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Box, PlusCircle, Truck, Warehouse } from 'lucide-react'
import { catalogApi, sellerApi } from '@/api/services'
import { Button, StatusBadge } from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { formatCurrency, SHIPMENT_STATUS_META } from '@/lib/format'

export function SellerDashboardPage() {
  const { user } = useAuth()
  const sellerId = user?.seller_info?.seller_id

  const { data: warehouses = [], isLoading: loadingWarehouses } = useQuery({
    queryKey: ['seller', 'warehouses'],
    queryFn: sellerApi.getWarehouses,
  })

  const { data: shipments = [], isLoading: loadingShipments } = useQuery({
    queryKey: ['seller', 'shipments'],
    queryFn: sellerApi.getShipments,
  })

  const { data: catalogRes } = useQuery({
    queryKey: ['products', { page: 1, limit: 100 }],
    queryFn: () => catalogApi.getProducts({ page: 1, limit: 100 }),
  })

  const myProducts = (catalogRes?.data ?? []).filter(
    (p) => sellerId !== undefined && p.seller_id === sellerId
  )
  const pendingShipments = shipments.filter((s) => s.status === 'PREPARING')
  const activeShipments = shipments.filter(
    (s) => s.status === 'SHIPPED' || s.status === 'IN_TRANSIT'
  )

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
            Operación diaria
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-ink">
            Hola, {user?.first_name ?? 'vendedor'}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/seller/metrics">
            <Button variant="outline">Ver métricas</Button>
          </Link>
          <Link to="/seller/products/new">
            <Button variant="secondary">
              <PlusCircle className="h-4 w-4" strokeWidth={1.75} />
              Publicar producto
            </Button>
          </Link>
        </div>
      </div>

      {/* Real-data operational summary cards (zero invented metrics) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/seller/products"
          className="rounded-[6px] border border-line bg-surface p-5 transition-colors hover:border-ink"
        >
          <div className="flex items-center justify-between text-ink-subtle">
            <span className="text-xs uppercase tracking-wider">Productos activos</span>
            <Box className="h-4 w-4" strokeWidth={1.6} />
          </div>
          <p className="mt-3 font-mono text-3xl font-medium text-ink tabular-nums">
            {myProducts.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Publicados en catálogo</p>
        </Link>

        <Link
          to="/seller/warehouses"
          className="rounded-[6px] border border-line bg-surface p-5 transition-colors hover:border-ink"
        >
          <div className="flex items-center justify-between text-ink-subtle">
            <span className="text-xs uppercase tracking-wider">Almacenes</span>
            <Warehouse className="h-4 w-4" strokeWidth={1.6} />
          </div>
          <p className="mt-3 font-mono text-3xl font-medium text-ink tabular-nums">
            {loadingWarehouses ? '—' : warehouses.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Bodegas configuradas</p>
        </Link>

        <Link
          to="/seller/shipments"
          className="rounded-[6px] border border-line bg-surface p-5 transition-colors hover:border-ink"
        >
          <div className="flex items-center justify-between text-ink-subtle">
            <span className="text-xs uppercase tracking-wider">Por despachar</span>
            <Truck className="h-4 w-4 text-terracotta" strokeWidth={1.6} />
          </div>
          <p className="mt-3 font-mono text-3xl font-medium text-ink tabular-nums">
            {loadingShipments ? '—' : pendingShipments.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Envíos en preparación</p>
        </Link>

        <Link
          to="/seller/shipments"
          className="rounded-[6px] border border-line bg-surface p-5 transition-colors hover:border-ink"
        >
          <div className="flex items-center justify-between text-ink-subtle">
            <span className="text-xs uppercase tracking-wider">En tránsito</span>
            <Truck className="h-4 w-4 text-forest" strokeWidth={1.6} />
          </div>
          <p className="mt-3 font-mono text-3xl font-medium text-ink tabular-nums">
            {loadingShipments ? '—' : activeShipments.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">De {shipments.length} envíos totales</p>
        </Link>
      </div>

      {/* Onboarding checklist when warehouse is missing */}
      {!loadingWarehouses && warehouses.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-[#E7CFA2] bg-[#FBF3E4] p-5">
          <div>
            <p className="text-sm font-semibold text-ink">
              Paso recomendado: registra tu primer almacén
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              Necesitas al menos un almacén asociado a una dirección antes de publicar productos.
            </p>
          </div>
          <Link to="/seller/warehouses">
            <Button size="sm" variant="primary">
              Crear almacén <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      )}

      {/* Recent Shipments */}
      <section className="rounded-[6px] border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-editorial text-xl font-normal text-ink">Envíos recientes</h2>
          <Link
            to="/seller/shipments"
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-terracotta"
          >
            Gestionar todos <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loadingShipments ? (
          <div className="space-y-2 p-5">
            <div className="skeleton-shimmer h-12 rounded" />
            <div className="skeleton-shimmer h-12 rounded" />
          </div>
        ) : shipments.length === 0 ? (
          <p className="p-6 text-sm text-ink-muted">
            Aún no tienes envíos asignados. Aparecerán aquí conforme los compradores ordenen tus
            productos.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-[11px] uppercase tracking-wider text-ink-subtle">
                <tr>
                  <th className="px-5 py-3 font-medium">Envío</th>
                  <th className="px-5 py-3 font-medium">Paquetería</th>
                  <th className="px-5 py-3 font-medium">Guía</th>
                  <th className="px-5 py-3 font-medium">Costo</th>
                  <th className="px-5 py-3 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shipments.slice(0, 6).map((s) => {
                  const meta = SHIPMENT_STATUS_META[s.status] ?? {
                    label: s.status,
                    tone: 'neutral' as const,
                  }
                  return (
                    <tr key={s.id} className="hover:bg-canvas/60">
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-ink">
                        #{s.id}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-ink">{s.carrier ?? '—'}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-ink-muted">
                        {s.tracking_number ?? 'Sin asignar'}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                        {formatCurrency(s.shipping_cost)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge label={meta.label} tone={meta.tone} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
