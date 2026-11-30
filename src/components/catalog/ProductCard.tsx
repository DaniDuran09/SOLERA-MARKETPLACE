import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ImageOff } from 'lucide-react'
import { formatCurrency, getDiscountPercent } from '@/lib/format'
import type { ProductSummary } from '@/types/api'

interface ProductCardProps {
  product: ProductSummary
  categoryName?: string
}

export function ProductCard({ product, categoryName }: ProductCardProps) {
  const [imgError, setImgError] = useState(false)
  const primaryImage = product.images?.[0]
  const discountPct = getDiscountPercent(product.base_price, product.final_price)
  const isOutOfStock = product.status === 'OUT_OF_STOCK' || product.stock_available <= 0

  return (
    <Link
      to={`/products/${product.public_id}`}
      className="group flex flex-col focus-visible:outline-none"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[4px] border border-line bg-stone/70 transition-colors group-hover:border-line-strong">
        {primaryImage && !imgError ? (
          <img
            src={primaryImage}
            alt={product.name}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-subtle">
            <ImageOff className="h-7 w-7" strokeWidth={1.3} />
            <span className="text-[11px] uppercase tracking-widest">Sin imagen</span>
          </div>
        )}

        {/* Minimal corner indicator: only discount or out-of-stock */}
        <div className="absolute left-2.5 top-2.5 flex flex-col gap-1.5">
          {isOutOfStock ? (
            <span className="rounded-[2px] bg-ink/85 px-2 py-0.5 text-[10px] font-medium tracking-wider text-surface uppercase">
              Agotado
            </span>
          ) : discountPct ? (
            <span className="rounded-[2px] bg-terracotta px-2 py-0.5 font-mono text-[11px] font-medium text-surface">
              -{discountPct}%
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-1 flex-col justify-between gap-1.5">
        <div>
          <p className="text-[11px] tracking-wider text-ink-subtle uppercase">
            {categoryName ?? product.category_id}
          </p>
          <h3 className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug text-ink transition-colors group-hover:text-terracotta">
            {product.name}
          </h3>
        </div>

        <div className="flex items-baseline gap-2 pt-1 tabular-nums">
          <span className="text-sm font-semibold text-ink">
            {formatCurrency(product.final_price)}
          </span>
          {product.final_price < product.base_price && (
            <span className="text-xs text-ink-subtle line-through">
              {formatCurrency(product.base_price)}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
