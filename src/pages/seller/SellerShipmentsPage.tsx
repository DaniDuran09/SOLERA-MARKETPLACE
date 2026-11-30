import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Pencil,
  RotateCcw,
  Truck,
  X,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { sellerApi } from '@/api/services'
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  StatusBadge,
} from '@/components/ui/Primitives'
import { useToast } from '@/context/ToastContext'
import { formatCurrency, formatDate, formatDateTime, SHIPMENT_STATUS_META } from '@/lib/format'
import type { ShipmentResponse, ShipmentStatus } from '@/types/api'

const STEPS: Array<{
  status: ShipmentStatus
  label: string
  description: string
  nextLabel?: string
}> = [
  {
    status: 'PREPARING',
    label: 'En preparación',
    description: 'Empacando el pedido en almacén.',
    nextLabel: 'Confirmar envío y notificar guía',
  },
  {
    status: 'SHIPPED',
    label: 'Enviado',
    description: 'Entregado a la paquetería con guía registrada.',
    nextLabel: 'Marcar en tránsito',
  },
  {
    status: 'IN_TRANSIT',
    label: 'En tránsito',
    description: 'Paquete en ruta hacia la dirección del comprador.',
    nextLabel: 'Confirmar entrega',
  },
  {
    status: 'DELIVERED',
    label: 'Entregado',
    description: 'Pedido recibido por el comprador.',
  },
]

const STATUS_FILTERS: Array<{ id: 'ALL' | ShipmentStatus; label: string }> = [
  { id: 'ALL', label: 'Todos' },
  { id: 'PREPARING', label: 'En preparación' },
  { id: 'SHIPPED', label: 'Enviados' },
  { id: 'IN_TRANSIT', label: 'En tránsito' },
  { id: 'DELIVERED', label: 'Entregados' },
  { id: 'CANCELLED', label: 'Cancelados' },
]

function ShipmentDetailDrawer({
  shipment,
  busy,
  onClose,
  onUpdate,
  onRequestCancel,
}: {
  shipment: ShipmentResponse | null
  busy: boolean
  onClose: () => void
  onUpdate: (payload: { shipmentId: number; status?: ShipmentStatus; tracking_number?: string }) => void
  onRequestCancel: (shipment: ShipmentResponse) => void
}) {
  const toast = useToast()
  const [trackingInput, setTrackingInput] = useState('')
  const [isEditingTracking, setIsEditingTracking] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    if (shipment) {
      setTrackingInput(shipment.tracking_number ?? '')
      setIsEditingTracking(!shipment.tracking_number && shipment.status === 'PREPARING')
      setValidationError(null)
    }
  }, [shipment])

  useEffect(() => {
    if (!shipment) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [shipment, onClose])

  if (!shipment) return null

  const statusMeta = SHIPMENT_STATUS_META[shipment.status] ?? {
    label: shipment.status,
    step: 0,
    tone: 'neutral' as const,
  }
  const isCancelled = shipment.status === 'CANCELLED'
  const currentStepIdx = STEPS.findIndex((s) => s.status === shipment.status)
  const nextStep = currentStepIdx >= 0 && currentStepIdx < STEPS.length - 1 ? STEPS[currentStepIdx + 1] : null
  const prevStep = currentStepIdx > 0 ? STEPS[currentStepIdx - 1] : null
  const primaryActionLabel = currentStepIdx >= 0 ? STEPS[currentStepIdx].nextLabel : undefined

  const trimmedTracking = trackingInput.trim()

  const handleAdvanceStep = () => {
    if (!nextStep) return
    setValidationError(null)

    const effectiveTracking = isEditingTracking
      ? trimmedTracking
      : (shipment.tracking_number ?? '').trim()

    // Regla estricta: no se puede pasar de PREPARING a SHIPPED sin número de guía
    if (shipment.status === 'PREPARING' && !effectiveTracking) {
      setIsEditingTracking(true)
      setValidationError('Ingresa el número de guía antes de marcar el pedido como enviado.')
      return
    }

    onUpdate({
      shipmentId: shipment.id,
      status: nextStep.status,
      tracking_number: isEditingTracking ? effectiveTracking || undefined : undefined,
    })
    setIsEditingTracking(false)
  }

  const handleSaveTrackingOnly = () => {
    setValidationError(null)
    if (!trimmedTracking) {
      setValidationError('Ingresa un número de guía válido.')
      return
    }
    onUpdate({
      shipmentId: shipment.id,
      tracking_number: trimmedTracking,
      status: shipment.status,
    })
    setIsEditingTracking(false)
  }

  const handleCopyTracking = () => {
    if (!shipment.tracking_number) return
    void navigator.clipboard.writeText(shipment.tracking_number)
    toast.success('Guía copiada', shipment.tracking_number)
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Detalle del envío #${shipment.id}`}
        className="flex h-full w-full max-w-lg flex-col border-l border-line bg-surface shadow-[0_0_48px_rgba(24,23,21,0.16)]"
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-editorial text-2xl font-normal text-ink">
                Envío #{shipment.id}
              </h2>
              <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              {shipment.carrier ?? 'Paquetería estándar'} · Costo{' '}
              <span className="font-mono text-ink">{formatCurrency(shipment.shipping_cost)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="rounded-[4px] p-1.5 text-ink-subtle transition-colors hover:bg-stone hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
          {/* Metadata Summary */}
          <dl className="grid grid-cols-2 gap-4 rounded-[4px] border border-line bg-canvas p-4 text-xs">
            <div>
              <dt className="text-ink-subtle">Fecha de despacho</dt>
              <dd className="mt-1 font-medium text-ink">
                {shipment.shipped_at ? formatDateTime(shipment.shipped_at) : 'Aún sin despachar'}
              </dd>
            </div>
            <div>
              <dt className="text-ink-subtle">
                {shipment.delivered_at ? 'Entregado el' : 'Entrega estimada'}
              </dt>
              <dd className="mt-1 font-medium text-ink">
                {shipment.delivered_at
                  ? formatDateTime(shipment.delivered_at)
                  : formatDate(shipment.estimated_delivered_at)}
              </dd>
            </div>
          </dl>

          {/* Vertical Sequential Progress (Read-only visual indicator, no skipping) */}
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">
              Progreso del envío
            </h3>

            {isCancelled ? (
              <div className="mt-3 rounded-[4px] border border-[#F2C3C3] bg-[#FDF6F6] p-4 text-xs text-danger">
                <p className="font-medium">Envío cancelado</p>
                <p className="mt-1 text-danger/85">
                  Si se canceló por error, puedes reactivarlo para volver a preparación.
                </p>
              </div>
            ) : (
              <ol className="mt-4 space-y-0">
                {STEPS.map((step, idx) => {
                  const completed = idx < currentStepIdx
                  const current = idx === currentStepIdx
                  const isLast = idx === STEPS.length - 1
                  return (
                    <li key={step.status} className="relative flex gap-3.5 pb-5 last:pb-0">
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className={`absolute left-[11px] top-6 h-[calc(100%-16px)] w-px ${
                            completed ? 'bg-ink' : 'bg-line'
                          }`}
                        />
                      )}
                      <span
                        className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-mono ${
                          completed
                            ? 'border-ink bg-ink text-surface'
                            : current
                              ? 'border-ink bg-surface text-ink font-semibold ring-2 ring-ink/15'
                              : 'border-line bg-canvas text-ink-subtle'
                        }`}
                      >
                        {completed ? <Check className="h-3.5 w-3.5" strokeWidth={2.2} /> : idx + 1}
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p
                          className={`text-sm ${
                            current
                              ? 'font-semibold text-ink'
                              : completed
                                ? 'font-medium text-ink'
                                : 'text-ink-subtle'
                          }`}
                        >
                          {step.label}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">{step.description}</p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>

          {/* Tracking Number Section (Read-only by default when set; explicit Edit button) */}
          {!isCancelled && (
            <div className="border-t border-line pt-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium tracking-wide text-ink uppercase">
                  Número de guía
                  {shipment.status === 'PREPARING' && (
                    <span className="ml-1 text-terracotta">*</span>
                  )}
                </span>
                {!isEditingTracking && shipment.status !== 'DELIVERED' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTrackingInput(shipment.tracking_number ?? '')
                      setValidationError(null)
                      setIsEditingTracking(true)
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
                  >
                    <Pencil className="h-3 w-3" />
                    {shipment.tracking_number ? 'Editar' : 'Capturar guía'}
                  </button>
                )}
              </div>

              {isEditingTracking ? (
                <div className="mt-2.5 space-y-2">
                  <FormField
                    label=""
                    htmlFor="drawer_tracking"
                    hint={
                      shipment.status === 'PREPARING'
                        ? 'Obligatorio para marcar el pedido como enviado.'
                        : 'Guarda el nuevo número para actualizar el rastreo del comprador.'
                    }
                    error={validationError ?? undefined}
                    className="[&>label]:hidden"
                  >
                    <Input
                      id="drawer_tracking"
                      value={trackingInput}
                      onChange={(e) => {
                        setTrackingInput(e.target.value)
                        if (validationError) setValidationError(null)
                      }}
                      placeholder="Ej. 1Z999AA10123456784"
                      className="font-mono text-xs"
                      disabled={busy}
                      autoFocus
                    />
                  </FormField>

                  <div className="flex items-center justify-end gap-2">
                    {shipment.tracking_number && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => {
                          setTrackingInput(shipment.tracking_number ?? '')
                          setValidationError(null)
                          setIsEditingTracking(false)
                        }}
                      >
                        Cancelar
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={busy}
                      onClick={handleSaveTrackingOnly}
                    >
                      Guardar guía
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 flex items-center justify-between gap-2 rounded-[4px] border border-line bg-canvas px-3.5 py-2.5">
                  <span className="truncate font-mono text-xs font-medium text-ink">
                    {shipment.tracking_number ?? 'Sin guía registrada'}
                  </span>
                  {shipment.tracking_number && (
                    <button
                      type="button"
                      onClick={handleCopyTracking}
                      title="Copiar guía"
                      className="shrink-0 rounded p-1 text-ink-subtle transition-colors hover:bg-stone hover:text-ink"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Drawer Footer: Strict Next Step + Subtle Undo / Cancel */}
        <div className="space-y-3 border-t border-line bg-canvas px-6 py-5">
          {isCancelled ? (
            <Button
              type="button"
              variant="primary"
              fullWidth
              loading={busy}
              onClick={() => onUpdate({ shipmentId: shipment.id, status: 'PREPARING' })}
            >
              <RotateCcw className="h-4 w-4" />
              Reactivar envío a preparación
            </Button>
          ) : (
            <>
              {nextStep && primaryActionLabel && (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={busy}
                  onClick={handleAdvanceStep}
                >
                  {primaryActionLabel}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}

              <div className="flex items-center justify-between pt-1">
                {prevStep ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onUpdate({ shipmentId: shipment.id, status: prevStep.status })}
                    className="inline-flex items-center gap-1.5 text-xs text-ink-muted transition-colors hover:text-ink disabled:opacity-45"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Regresar a &ldquo;{prevStep.label}&rdquo;
                  </button>
                ) : (
                  <span />
                )}

                {shipment.status !== 'DELIVERED' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRequestCancel(shipment)}
                    className="text-xs text-ink-subtle transition-colors hover:text-danger disabled:opacity-45"
                  >
                    Cancelar envío
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>,
    document.body
  )
}

export function SellerShipmentsPage() {
  const queryClient = useQueryClient()
  const toast = useToast()

  const [statusFilter, setStatusFilter] = useState<'ALL' | ShipmentStatus>('ALL')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [cancelTarget, setCancelTarget] = useState<ShipmentResponse | null>(null)

  const {
    data: shipments = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['seller', 'shipments'],
    queryFn: sellerApi.getShipments,
  })

  const updateMutation = useMutation({
    mutationFn: ({
      shipmentId,
      tracking_number,
      status,
    }: {
      shipmentId: number
      tracking_number?: string
      status?: ShipmentStatus
    }) =>
      sellerApi.updateShipment(shipmentId, {
        tracking_number: tracking_number !== undefined ? tracking_number : undefined,
        status,
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'shipments'] })
      const label = SHIPMENT_STATUS_META[updated.status]?.label ?? updated.status
      toast.success(`Envío #${updated.id} actualizado`, `Estado actual: ${label}.`)
      setCancelTarget(null)
    },
    onError: (err) => {
      toast.error(
        'No se pudo actualizar el envío',
        err instanceof ApiError ? err.message : 'Intenta nuevamente.'
      )
    },
  })

  const selectedShipment = shipments.find((s) => s.id === selectedId) ?? null

  const countByStatus = (id: 'ALL' | ShipmentStatus) =>
    id === 'ALL' ? shipments.length : shipments.filter((s) => s.status === id).length

  const filtered =
    statusFilter === 'ALL' ? shipments : shipments.filter((s) => s.status === statusFilter)

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="border-b border-line pb-5">
        <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
          Despacho y entregas
        </p>
        <h1 className="mt-1 font-editorial text-3xl font-normal text-ink">
          Envíos y guías de rastreo
        </h1>
        <p className="mt-1 text-xs text-ink-muted">
          Selecciona un envío para ver su progreso, capturar la guía o avanzar al siguiente paso.
        </p>
      </div>

      {/* Status Filter Tabs with Counts */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((f) => {
          const count = countByStatus(f.id)
          const active = statusFilter === f.id
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`inline-flex items-center gap-2 rounded-[4px] border px-3 py-1.5 text-xs transition-colors ${
                active
                  ? 'border-ink bg-ink font-medium text-surface'
                  : 'border-line bg-surface text-ink-muted hover:border-ink hover:text-ink'
              }`}
            >
              <span>{f.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? 'text-surface/75' : 'text-ink-subtle'
                }`}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          <div className="skeleton-shimmer h-14 rounded-[6px]" />
          <div className="skeleton-shimmer h-14 rounded-[6px]" />
        </div>
      ) : isError ? (
        <ErrorState
          message={error instanceof ApiError ? error.message : 'Error al cargar los envíos.'}
          onRetry={() => void refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-5 w-5" strokeWidth={1.6} />}
          title="No hay envíos en esta categoría"
          description="Cuando recibas órdenes con productos de tus almacenes, aparecerán aquí para gestionarlos."
        />
      ) : (
        <div className="overflow-hidden rounded-[6px] border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-[11px] uppercase tracking-wider text-ink-subtle">
                <tr>
                  <th className="px-5 py-3 font-medium">Envío</th>
                  <th className="px-5 py-3 font-medium">Paquetería</th>
                  <th className="px-5 py-3 font-medium">Guía</th>
                  <th className="px-5 py-3 font-medium">Costo</th>
                  <th className="px-5 py-3 font-medium">Entrega est.</th>
                  <th className="px-5 py-3 font-medium">Estado</th>
                  <th className="w-10 px-4 py-3" aria-label="Abrir detalle" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((s) => {
                  const meta = SHIPMENT_STATUS_META[s.status] ?? {
                    label: s.status,
                    tone: 'neutral' as const,
                  }
                  const isSelected = selectedId === s.id
                  return (
                    <tr
                      key={s.id}
                      onClick={() => setSelectedId(s.id)}
                      className={`group cursor-pointer transition-colors ${
                        isSelected ? 'bg-stone/70' : 'hover:bg-canvas/70'
                      }`}
                    >
                      <td className="px-5 py-4 font-mono text-xs font-semibold text-ink">
                        #{s.id}
                      </td>
                      <td className="px-5 py-4 text-xs text-ink">{s.carrier ?? '—'}</td>
                      <td className="px-5 py-4 font-mono text-xs text-ink-muted">
                        {s.tracking_number ?? 'Sin asignar'}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs tabular-nums text-ink">
                        {formatCurrency(s.shipping_cost)}
                      </td>
                      <td className="px-5 py-4 text-xs text-ink-muted">
                        {formatDate(s.delivered_at ?? s.estimated_delivered_at)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge label={meta.label} tone={meta.tone} />
                      </td>
                      <td className="px-4 py-4 text-right text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-ink">
                        <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ShipmentDetailDrawer
        shipment={selectedShipment}
        busy={updateMutation.isPending}
        onClose={() => setSelectedId(null)}
        onUpdate={(payload) => updateMutation.mutate(payload)}
        onRequestCancel={(s) => setCancelTarget(s)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() =>
          cancelTarget &&
          updateMutation.mutate({ shipmentId: cancelTarget.id, status: 'CANCELLED' })
        }
        loading={updateMutation.isPending}
        title={`Cancelar envío #${cancelTarget?.id ?? ''}`}
        description="El envío pasará a estado Cancelado y el comprador verá la actualización. Podrás reactivarlo después si fue un error."
        confirmLabel="Sí, cancelar envío"
      />
    </div>
  )
}
