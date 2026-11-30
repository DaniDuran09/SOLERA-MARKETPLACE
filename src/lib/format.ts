import type { CategoryNode, OrderStatus, ShipmentStatus } from '@/types/api'

const currencyFormatter = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const shortDateFormatter = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatCurrency(amount: number | null | undefined): string {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '$0.00'
  return currencyFormatter.format(amount)
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return shortDateFormatter.format(date)
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return dateTimeFormatter.format(date)
}

export function getDiscountPercent(basePrice: number, finalPrice: number): number | null {
  if (basePrice <= 0 || finalPrice >= basePrice) return null
  return Math.round(((basePrice - finalPrice) / basePrice) * 100)
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  PENDING_PAYMENT: { label: 'Pago pendiente', tone: 'warning' },
  PAID: { label: 'Pagada', tone: 'info' },
  PARTIALLY_SHIPPED: { label: 'Envío parcial', tone: 'info' },
  COMPLETED: { label: 'Completada', tone: 'success' },
  CANCELLED: { label: 'Cancelada', tone: 'danger' },
}

export const SHIPMENT_STATUS_META: Record<
  ShipmentStatus,
  { label: string; step: number; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  PREPARING: { label: 'En preparación', step: 1, tone: 'warning' },
  SHIPPED: { label: 'Enviado', step: 2, tone: 'info' },
  IN_TRANSIT: { label: 'En tránsito', step: 3, tone: 'info' },
  DELIVERED: { label: 'Entregado', step: 4, tone: 'success' },
  CANCELLED: { label: 'Cancelado', step: 0, tone: 'danger' },
}

export function flattenCategories(nodes: CategoryNode[], depth = 0): Array<CategoryNode & { depth: number }> {
  const result: Array<CategoryNode & { depth: number }> = []
  for (const node of nodes) {
    result.push({ ...node, depth })
    if (node.children && node.children.length > 0) {
      result.push(...flattenCategories(node.children, depth + 1))
    }
  }
  return result
}

export function findCategoryById(nodes: CategoryNode[], id: string): CategoryNode | undefined {
  for (const node of nodes) {
    if (node.category_id === id) return node
    if (node.children) {
      const found = findCategoryById(node.children, id)
      if (found) return found
    }
  }
  return undefined
}
