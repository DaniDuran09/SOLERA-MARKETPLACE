import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { catalogApi } from '@/api/services'
import { ProductCard } from '@/components/catalog/ProductCard'
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  ProductCardSkeleton,
} from '@/components/ui/Primitives'
import { flattenCategories } from '@/lib/format'
import type { CategoryNode } from '@/types/api'

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const q = searchParams.get('q') ?? ''
  const categoryId = searchParams.get('category_id') ?? ''
  const tag = searchParams.get('tag') ?? ''
  const minPriceParam = searchParams.get('min_price') ?? ''
  const maxPriceParam = searchParams.get('max_price') ?? ''
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)
  const limit = 16

  const [localSearch, setLocalSearch] = useState(q)
  const [localMin, setLocalMin] = useState(minPriceParam)
  const [localMax, setLocalMax] = useState(maxPriceParam)

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
    staleTime: 5 * 60_000,
  })

  const { data: trendingTags } = useQuery({
    queryKey: ['tags', 'trending'],
    queryFn: () => catalogApi.getTrendingTags(15),
    staleTime: 5 * 60_000,
  })

  const {
    data: productsRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      'products',
      { page, limit, q, category_id: categoryId, tag, min_price: minPriceParam, max_price: maxPriceParam },
    ],
    queryFn: () =>
      catalogApi.getProducts({
        page,
        limit,
        q: q || undefined,
        category_id: categoryId || undefined,
        tag: tag || undefined,
        min_price: minPriceParam ? Number(minPriceParam) : undefined,
        max_price: maxPriceParam ? Number(maxPriceParam) : undefined,
      }),
  })

  const flatCategories = flattenCategories(categories ?? [])
  const categoryMap = new Map(flatCategories.map((c) => [c.category_id, c.name]))
  const products = productsRes?.data ?? []
  const meta = productsRes?.meta

  const updateParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') {
        next.delete(k)
      } else {
        next.set(k, v)
      }
    }
    if (!('page' in updates)) {
      next.set('page', '1')
    }
    setSearchParams(next)
  }

  const clearAllFilters = () => {
    setLocalSearch('')
    setLocalMin('')
    setLocalMax('')
    setSearchParams({})
  }

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    updateParam({ q: localSearch.trim() || null })
  }

  const handlePriceSubmit = (e: FormEvent) => {
    e.preventDefault()
    updateParam({
      min_price: localMin.trim() || null,
      max_price: localMax.trim() || null,
    })
    setMobileFiltersOpen(false)
  }

  const hasActiveFilters = Boolean(q || categoryId || tag || minPriceParam || maxPriceParam)

  const renderCategoryTree = (nodes: CategoryNode[], depth = 0) => (
    <ul className={depth > 0 ? 'mt-1 ml-3 space-y-1 border-l border-line pl-3' : 'space-y-1'}>
      {nodes
        .filter((n) => n.is_active)
        .map((node) => {
          const isSelected = categoryId === node.category_id
          return (
            <li key={node.category_id}>
              <button
                type="button"
                onClick={() => {
                  updateParam({ category_id: isSelected ? null : node.category_id })
                  setMobileFiltersOpen(false)
                }}
                className={`w-full rounded-[3px] px-2 py-1.5 text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-ink font-medium text-surface'
                    : 'text-ink-muted hover:bg-stone hover:text-ink'
                }`}
              >
                {node.name}
              </button>
              {node.children && node.children.length > 0 && renderCategoryTree(node.children, depth + 1)}
            </li>
          )
        })}
    </ul>
  )

  const filtersPanel = (
    <div className="space-y-7">
      {/* Categories */}
      <div>
        <h3 className="text-[11px] font-semibold tracking-[0.16em] text-ink uppercase">
          Categorías
        </h3>
        <div className="mt-3">
          {categories && categories.length > 0 ? (
            renderCategoryTree(categories)
          ) : (
            <p className="text-xs text-ink-subtle">Sin categorías disponibles.</p>
          )}
        </div>
      </div>

      {/* Price Range */}
      <form onSubmit={handlePriceSubmit} className="border-t border-line pt-6">
        <h3 className="text-[11px] font-semibold tracking-[0.16em] text-ink uppercase">
          Rango de precio
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="Mín."
            value={localMin}
            onChange={(e) => setLocalMin(e.target.value)}
            aria-label="Precio mínimo"
            className="h-9 text-xs tabular-nums"
          />
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="Máx."
            value={localMax}
            onChange={(e) => setLocalMax(e.target.value)}
            aria-label="Precio máximo"
            className="h-9 text-xs tabular-nums"
          />
        </div>
        <Button type="submit" variant="outline" size="sm" fullWidth className="mt-2.5">
          Aplicar precio
        </Button>
      </form>

      {/* Trending Tags */}
      {trendingTags && trendingTags.length > 0 && (
        <div className="border-t border-line pt-6">
          <h3 className="text-[11px] font-semibold tracking-[0.16em] text-ink uppercase">
            Etiquetas populares
          </h3>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {trendingTags.map((t) => {
              const active = tag.toLowerCase() === t.name.toLowerCase()
              return (
                <button
                  key={t.tag_id}
                  type="button"
                  onClick={() => {
                    updateParam({ tag: active ? null : t.name })
                    setMobileFiltersOpen(false)
                  }}
                  className={`rounded-[3px] border px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? 'border-terracotta bg-terracotta text-surface'
                      : 'border-line bg-surface text-ink-muted hover:border-ink hover:text-ink'
                  }`}
                >
                  {t.name}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10">
      {/* Catalog Header */}
      <div className="flex flex-col gap-5 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
            Catálogo
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-ink sm:text-4xl">
            {categoryId ? (categoryMap.get(categoryId) ?? categoryId) : 'Todos los productos'}
          </h1>
          {meta && (
            <p className="mt-1 text-xs text-ink-muted tabular-nums">
              {meta.total_items} {meta.total_items === 1 ? 'resultado' : 'resultados'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
              strokeWidth={1.6}
            />
            <Input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar por nombre o tag..."
              className="pl-9"
            />
          </form>
          <Button
            type="button"
            variant="outline"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.6} />
            Filtros
          </Button>
        </div>
      </div>

      {/* Active filter summary */}
      {hasActiveFilters && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-subtle">Filtros activos:</span>
          {q && (
            <button
              type="button"
              onClick={() => {
                setLocalSearch('')
                updateParam({ q: null })
              }}
              className="inline-flex items-center gap-1 rounded-[3px] border border-line bg-surface px-2.5 py-1 text-xs text-ink hover:border-ink"
            >
              Búsqueda: &ldquo;{q}&rdquo; <X className="h-3 w-3" />
            </button>
          )}
          {categoryId && (
            <button
              type="button"
              onClick={() => updateParam({ category_id: null })}
              className="inline-flex items-center gap-1 rounded-[3px] border border-line bg-surface px-2.5 py-1 text-xs text-ink hover:border-ink"
            >
              Categoría: {categoryMap.get(categoryId) ?? categoryId} <X className="h-3 w-3" />
            </button>
          )}
          {tag && (
            <button
              type="button"
              onClick={() => updateParam({ tag: null })}
              className="inline-flex items-center gap-1 rounded-[3px] border border-line bg-surface px-2.5 py-1 text-xs text-ink hover:border-ink"
            >
              Tag: {tag} <X className="h-3 w-3" />
            </button>
          )}
          {(minPriceParam || maxPriceParam) && (
            <button
              type="button"
              onClick={() => {
                setLocalMin('')
                setLocalMax('')
                updateParam({ min_price: null, max_price: null })
              }}
              className="inline-flex items-center gap-1 rounded-[3px] border border-line bg-surface px-2.5 py-1 text-xs text-ink hover:border-ink"
            >
              Precio: {minPriceParam || '0'} – {maxPriceParam || '∞'} <X className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-1 text-xs font-medium text-terracotta hover:underline"
          >
            Limpiar todo
          </button>
        </div>
      )}

      {/* Main Content Layout */}
      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-24">{filtersPanel}</div>
        </aside>

        {/* Mobile Filter Drawer */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-ink/45" onClick={() => setMobileFiltersOpen(false)} />
            <div className="relative z-10 ml-auto flex h-full w-80 max-w-full flex-col overflow-y-auto bg-canvas p-6">
              <div className="mb-6 flex items-center justify-between border-b border-line pb-4">
                <h2 className="font-editorial text-xl text-ink">Filtros</h2>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="rounded p-1 text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filtersPanel}
            </div>
          </div>
        )}

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {isLoading ? (
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : isError ? (
            <ErrorState
              message={
                error instanceof ApiError ? error.message : 'No pudimos cargar los productos.'
              }
              onRetry={() => void refetch()}
            />
          ) : products.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" strokeWidth={1.6} />}
              title={
                hasActiveFilters
                  ? 'Sin resultados para esta búsqueda'
                  : 'Aún no hay productos publicados'
              }
              description={
                hasActiveFilters
                  ? 'Intenta ajustar los filtros de precio, categoría o término de búsqueda.'
                  : 'El catálogo está vacío por el momento. Los productos aparecerán aquí en cuanto los vendedores los publiquen.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="outline" onClick={clearAllFilters}>
                    Limpiar filtros
                  </Button>
                ) : (
                  <Link to="/seller/products/new">
                    <Button variant="outline">Publicar un producto</Button>
                  </Link>
                )
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3">
                {products.map((product) => (
                  <ProductCard
                    key={product.public_id}
                    product={product}
                    categoryName={categoryMap.get(product.category_id)}
                  />
                ))}
              </div>

              {/* Pagination */}
              {meta && meta.total_pages > 1 && (
                <div className="mt-12 flex items-center justify-between border-t border-line pt-6">
                  <p className="text-xs text-ink-muted tabular-nums">
                    Página {meta.page} de {meta.total_pages}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={meta.page <= 1}
                      onClick={() => updateParam({ page: String(meta.page - 1) })}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Anterior
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={meta.page >= meta.total_pages}
                      onClick={() => updateParam({ page: String(meta.page + 1) })}
                    >
                      Siguiente
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
