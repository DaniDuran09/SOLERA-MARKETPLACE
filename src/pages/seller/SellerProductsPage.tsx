import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Box,
  DollarSign,
  ExternalLink,
  ImageOff,
  Percent,
  PlusCircle,
  Search,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { catalogApi, sellerApi } from '@/api/services'
import {
  Button,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Modal,
  Select,
  StatusBadge,
} from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { formatCurrency } from '@/lib/format'
import type { DiscountType, ProductSummary } from '@/types/api'

export function SellerProductsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const toast = useToast()
  const sellerId = user?.seller_info?.seller_id

  const [lookupId, setLookupId] = useState('')
  const [lookedUpProducts, setLookedUpProducts] = useState<ProductSummary[]>([])
  const [priceTarget, setPriceTarget] = useState<ProductSummary | null>(null)
  const [newPrice, setNewPrice] = useState('')
  const [discountTarget, setDiscountTarget] = useState<ProductSummary | null>(null)

  const [discountTitle, setDiscountTitle] = useState('')
  const [discountType, setDiscountType] = useState<DiscountType>('PERCENTAGE')
  const [discountValue, setDiscountValue] = useState('')
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 16))
  const [endDate, setEndDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 14)
    return d.toISOString().slice(0, 16)
  })

  const {
    data: catalogRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['products', { page: 1, limit: 100 }],
    queryFn: () => catalogApi.getProducts({ page: 1, limit: 100 }),
  })

  const sellerProductsMap = new Map<string, ProductSummary>()
  for (const p of catalogRes?.data ?? []) {
    if (sellerId === undefined || p.seller_id === sellerId) {
      sellerProductsMap.set(p.public_id, p)
    }
  }
  for (const p of lookedUpProducts) {
    sellerProductsMap.set(p.public_id, p)
  }
  const products = Array.from(sellerProductsMap.values())

  const lookupMutation = useMutation({
    mutationFn: (id: string) => catalogApi.getProductDetail(id),
    onSuccess: (prod) => {
      setLookedUpProducts((prev) => [prod, ...prev.filter((p) => p.public_id !== prod.public_id)])
      setLookupId('')
      toast.success('Producto cargado', prod.name)
    },
    onError: (err) => {
      toast.error(
        'No se encontró el producto',
        err instanceof ApiError ? err.message : 'Verifica el identificador ingresado.'
      )
    },
  })

  const priceMutation = useMutation({
    mutationFn: ({ publicId, price }: { publicId: string; price: number }) =>
      sellerApi.updateProductPrice(publicId, { price }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Precio actualizado', 'Se registró la nueva revisión de precio.')
      setPriceTarget(null)
    },
    onError: (err) => {
      toast.error(
        'Error al actualizar precio',
        err instanceof ApiError ? err.message : 'Intenta nuevamente.'
      )
    },
  })

  const discountMutation = useMutation({
    mutationFn: ({
      publicId,
      title,
      discount_type,
      discount_value,
      start_date,
      end_date,
    }: {
      publicId: string
      title: string
      discount_type: DiscountType
      discount_value: number
      start_date: string
      end_date: string
    }) =>
      sellerApi.createDiscount(publicId, {
        title,
        discount_type,
        discount_value,
        start_date,
        end_date,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Descuento programado', `"${discountTitle}" quedó activo en el producto.`)
      setDiscountTarget(null)
      setDiscountTitle('')
      setDiscountValue('')
    },
    onError: (err) => {
      toast.error(
        'Error al crear descuento',
        err instanceof ApiError ? err.message : 'Verifica las fechas y el valor.'
      )
    },
  })

  const handlePriceSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!priceTarget) return
    const parsed = Number(newPrice)
    if (Number.isNaN(parsed) || parsed < 0.01) {
      toast.error('Precio inválido', 'Ingresa un monto mayor o igual a 0.01.')
      return
    }
    priceMutation.mutate({ publicId: priceTarget.public_id, price: parsed })
  }

  const handleDiscountSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!discountTarget) return
    const parsed = Number(discountValue)
    if (!discountTitle.trim() || Number.isNaN(parsed) || parsed <= 0) {
      toast.error('Datos incompletos', 'Revisa el título y valor del descuento.')
      return
    }
    const toMysqlSafeIso = (val: string) =>
      new Date(val).toISOString().replace(/\.\d{3}Z$/, 'Z')

    discountMutation.mutate({
      publicId: discountTarget.public_id,
      title: discountTitle.trim(),
      discount_type: discountType,
      discount_value: parsed,
      start_date: toMysqlSafeIso(startDate),
      end_date: toMysqlSafeIso(endDate),
    })
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
            Catálogo del vendedor
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-ink">
            Productos, precios y descuentos
          </h1>
        </div>
        <Link to="/seller/products/new">
          <Button variant="secondary">
            <PlusCircle className="h-4 w-4" />
            Publicar producto
          </Button>
        </Link>
      </div>

      {/* Direct lookup by UUID (useful when paginated catalog has many items) */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (lookupId.trim()) lookupMutation.mutate(lookupId.trim())
        }}
        className="flex flex-wrap items-center gap-2 rounded-[6px] border border-line bg-surface p-4"
      >
        <Search className="h-4 w-4 text-ink-subtle" />
        <Input
          value={lookupId}
          onChange={(e) => setLookupId(e.target.value)}
          placeholder="Buscar producto por identificador para editar precio o descuento..."
          className="min-w-[240px] flex-1 border-0 bg-transparent px-1 focus:border-0"
        />
        <Button type="submit" variant="outline" size="sm" loading={lookupMutation.isPending}>
          Cargar producto
        </Button>
      </form>

      {isLoading ? (
        <div className="space-y-3">
          <div className="skeleton-shimmer h-16 rounded-[6px]" />
          <div className="skeleton-shimmer h-16 rounded-[6px]" />
        </div>
      ) : isError ? (
        <ErrorState
          message={
            error instanceof ApiError
              ? error.message
              : 'No pudimos cargar el catálogo de productos.'
          }
          onRetry={() => void refetch()}
        />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Box className="h-5 w-5" strokeWidth={1.6} />}
          title="No se encontraron productos de tu tienda"
          description="Publica tu primer producto en SOLERA o busca uno existente por su identificador."
          action={
            <Link to="/seller/products/new">
              <Button variant="secondary">Publicar primer producto</Button>
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[6px] border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-[11px] uppercase tracking-wider text-ink-subtle">
                <tr>
                  <th className="px-5 py-3 font-medium">Producto</th>
                  <th className="px-5 py-3 font-medium">Precio base</th>
                  <th className="px-5 py-3 font-medium">Precio final</th>
                  <th className="px-5 py-3 font-medium">Stock</th>
                  <th className="px-5 py-3 font-medium">Estado</th>
                  <th className="px-5 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.map((product) => (
                  <tr key={product.public_id} className="hover:bg-canvas/50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-[4px] border border-line bg-stone">
                          {product.images?.[0] ? (
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-ink-subtle">
                              <ImageOff className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/products/${product.public_id}`}
                            className="inline-flex items-center gap-1 font-medium text-ink hover:text-terracotta"
                          >
                            <span className="max-w-[240px] truncate">{product.name}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                          </Link>
                          <p className="font-mono text-[11px] text-ink-subtle">
                            {product.category_id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                      {formatCurrency(product.base_price)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold tabular-nums">
                      {formatCurrency(product.final_price)}
                      {product.active_discount && (
                        <span className="ml-1.5 text-[10px] font-normal text-terracotta">
                          ({product.active_discount.title})
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                      {product.stock_available}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge
                        label={product.status}
                        tone={
                          product.status === 'ACTIVE'
                            ? 'success'
                            : product.status === 'OUT_OF_STOCK'
                              ? 'danger'
                              : 'neutral'
                        }
                      />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setPriceTarget(product)
                            setNewPrice(String(product.base_price))
                          }}
                        >
                          <DollarSign className="h-3.5 w-3.5" />
                          Precio
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDiscountTarget(product)}
                        >
                          <Percent className="h-3.5 w-3.5" />
                          Descuento
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Update Price Modal */}
      <Modal
        open={Boolean(priceTarget)}
        onClose={() => setPriceTarget(null)}
        title="Actualizar precio"
        description={
          priceTarget
            ? `${priceTarget.name} · Registra una nueva revisión histórica en el catálogo.`
            : undefined
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handlePriceSubmit} className="space-y-4">
          <FormField label="Nuevo precio base (MXN)" htmlFor="upd_price" required>
            <Input
              id="upd_price"
              type="number"
              step="0.01"
              min="0.01"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="font-mono"
              required
              autoFocus
            />
          </FormField>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setPriceTarget(null)}>
              Cancelar
            </Button>
            <Button type="submit" loading={priceMutation.isPending}>
              Guardar precio
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Discount Modal */}
      <Modal
        open={Boolean(discountTarget)}
        onClose={() => setDiscountTarget(null)}
        title="Programar descuento"
        description={discountTarget?.name}
      >
        <form onSubmit={handleDiscountSubmit} className="space-y-4">
          <FormField label="Título de la promoción" htmlFor="disc_title" required>
            <Input
              id="disc_title"
              maxLength={45}
              placeholder="Promo Verano"
              value={discountTitle}
              onChange={(e) => setDiscountTitle(e.target.value)}
              required
            />
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Tipo de descuento" htmlFor="disc_type" required>
              <Select
                id="disc_type"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as DiscountType)}
              >
                <option value="PERCENTAGE">Porcentaje (%)</option>
                <option value="FIXED_AMOUNT">Monto fijo ($)</option>
              </Select>
            </FormField>

            <FormField label="Valor" htmlFor="disc_val" required>
              <Input
                id="disc_val"
                type="number"
                step="0.01"
                min="0.01"
                placeholder={discountType === 'PERCENTAGE' ? '15' : '250'}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="font-mono"
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Inicio" htmlFor="disc_start" required>
              <Input
                id="disc_start"
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Fin" htmlFor="disc_end" required>
              <Input
                id="disc_end"
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setDiscountTarget(null)}>
              Cancelar
            </Button>
            <Button type="submit" variant="secondary" loading={discountMutation.isPending}>
              Activar descuento
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
