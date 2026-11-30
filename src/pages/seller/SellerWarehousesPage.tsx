import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MapPin, Plus, Warehouse } from 'lucide-react'
import { ApiError } from '@/api/client'
import { sellerApi, userApi } from '@/api/services'
import { AddressFormModal } from '@/components/account/AccountModals'
import {
  Button,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Modal,
  Select,
} from '@/components/ui/Primitives'
import { useToast } from '@/context/ToastContext'

export function SellerWarehousesPage() {
  const queryClient = useQueryClient()
  const toast = useToast()

  const [warehouseModalOpen, setWarehouseModalOpen] = useState(false)
  const [addressModalOpen, setAddressModalOpen] = useState(false)
  const [name, setName] = useState('')
  const [addressId, setAddressId] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const {
    data: warehouses = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['seller', 'warehouses'],
    queryFn: sellerApi.getWarehouses,
  })

  const { data: addresses = [] } = useQuery({
    queryKey: ['user', 'addresses'],
    queryFn: userApi.getAddresses,
  })

  const addressMap = new Map(addresses.map((a) => [a.id, a]))

  const createMutation = useMutation({
    mutationFn: sellerApi.createWarehouse,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'warehouses'] })
      toast.success('Almacén creado', `"${name.trim()}" listo para asignar inventario.`)
      setWarehouseModalOpen(false)
      setName('')
      setAddressId('')
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No pudimos crear el almacén.')
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    const resolvedAddressId = Number(addressId || addresses[0]?.id)
    if (!name.trim()) {
      setErrorMsg('El nombre del almacén es obligatorio.')
      return
    }
    if (!resolvedAddressId) {
      setErrorMsg('Selecciona o registra una dirección para el almacén.')
      return
    }
    createMutation.mutate({ name: name.trim(), address_id: resolvedAddressId })
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
            Logística e inventario
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-ink">Almacenes</h1>
        </div>
        <Button onClick={() => setWarehouseModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Nuevo almacén
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="skeleton-shimmer h-32 rounded-[6px]" />
          <div className="skeleton-shimmer h-32 rounded-[6px]" />
        </div>
      ) : isError ? (
        <ErrorState
          message={error instanceof ApiError ? error.message : 'Error al consultar almacenes.'}
          onRetry={() => void refetch()}
        />
      ) : warehouses.length === 0 ? (
        <EmptyState
          icon={<Warehouse className="h-5 w-5" strokeWidth={1.6} />}
          title="Sin almacenes registrados"
          description="Registra al menos un almacén asociado a una dirección para poder publicar productos y asignar inventario inicial."
          action={
            <Button onClick={() => setWarehouseModalOpen(true)}>Crear primer almacén</Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {warehouses.map((wh) => {
            const addr = addressMap.get(wh.address_id)
            return (
              <div
                key={wh.id}
                className="rounded-[6px] border border-line bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Warehouse className="h-4 w-4 text-forest" strokeWidth={1.65} />
                    <h2 className="text-sm font-semibold text-ink">{wh.name}</h2>
                  </div>
                  <span className="font-mono text-[11px] text-ink-subtle">#{wh.id}</span>
                </div>

                <div className="mt-3 flex items-start gap-2 border-t border-line pt-3 text-xs text-ink-muted">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-subtle" />
                  {addr ? (
                    <span>
                      {addr.street} {addr.ext_num}, {addr.city}, {addr.state} (CP {addr.postal_code}
                      )
                    </span>
                  ) : (
                    <span>Dirección asociada #{wh.address_id}</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={warehouseModalOpen}
        onClose={() => setWarehouseModalOpen(false)}
        title="Registrar almacén"
        description="Asocia un punto de despacho a una dirección guardada en tu cuenta."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-[4px] border border-[#F2C3C3] bg-[#FDF6F6] px-3.5 py-2.5 text-xs text-danger">
              {errorMsg}
            </div>
          )}

          <FormField label="Nombre del almacén" htmlFor="wh_name" required>
            <Input
              id="wh_name"
              placeholder="Bodega Central Cuernavaca"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </FormField>

          <FormField label="Dirección asociada" htmlFor="wh_addr" required>
            <div className="flex gap-2">
              <Select
                id="wh_addr"
                value={addressId || (addresses[0] ? String(addresses[0].id) : '')}
                onChange={(e) => setAddressId(e.target.value)}
                required
              >
                {addresses.length === 0 ? (
                  <option value="">Sin direcciones registradas</option>
                ) : (
                  addresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.street} {a.ext_num}, {a.city} ({a.postal_code})
                    </option>
                  ))
                )}
              </Select>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddressModalOpen(true)}
                className="shrink-0"
              >
                + Dirección
              </Button>
            </div>
          </FormField>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setWarehouseModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={createMutation.isPending} disabled={addresses.length === 0}>
              Crear almacén
            </Button>
          </div>
        </form>
      </Modal>

      <AddressFormModal
        open={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        onCreated={(addr) => setAddressId(String(addr.id))}
      />
    </div>
  )
}
