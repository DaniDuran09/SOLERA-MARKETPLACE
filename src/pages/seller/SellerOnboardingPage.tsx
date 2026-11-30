import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Box, CheckCircle2, Store, Truck, Warehouse } from 'lucide-react'
import { ApiError } from '@/api/client'
import { sellerApi } from '@/api/services'
import { Button, FormField, Input } from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'

export function SellerOnboardingPage() {
  const navigate = useNavigate()
  const { user, refreshUser } = useAuth()
  const toast = useToast()

  const [rfc, setRfc] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const onboardingMutation = useMutation({
    mutationFn: sellerApi.onboarding,
    onSuccess: async (res) => {
      await refreshUser()
      toast.success('Cuenta de vendedor activada', `Seller ID #${res.seller_id} listo para operar.`)
      navigate('/seller', { replace: true })
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'No pudimos activar tu perfil de vendedor. Verifica tu RFC.'
      )
    },
  })

  if (user?.is_seller) {
    return <Navigate to="/seller" replace />
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    const cleaned = rfc.trim().toUpperCase()
    if (cleaned.length < 12 || cleaned.length > 13) {
      setErrorMsg('Ingresa un RFC válido de 12 o 13 caracteres (ej. MEGC950821ABC).')
      return
    }
    onboardingMutation.mutate({ rfc: cleaned })
  }

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-14 sm:px-6 lg:px-10">
      <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6">
          <p className="text-xs font-medium tracking-[0.2em] text-forest uppercase">
            SOLERA Seller Center
          </p>
          <h1 className="mt-3 font-editorial text-4xl font-light leading-tight text-ink">
            Activa tu cuenta de vendedor en minutos.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-ink-muted">
            Tu cuenta actual de comprador puede habilitar herramientas profesionales de venta sin
            perder tu historial ni tus direcciones.
          </p>

          <div className="mt-8 space-y-4 border-t border-line pt-6">
            <div className="flex items-start gap-3">
              <Warehouse className="mt-0.5 h-4 w-4 shrink-0 text-forest" strokeWidth={1.65} />
              <div>
                <p className="text-sm font-medium text-ink">Gestión de almacenes</p>
                <p className="text-xs text-ink-muted">
                  Asocia una o más bodegas a tus direcciones registradas para controlar inventario.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Box className="mt-0.5 h-4 w-4 shrink-0 text-forest" strokeWidth={1.65} />
              <div>
                <p className="text-sm font-medium text-ink">Catálogo con atributos dinámicos</p>
                <p className="text-xs text-ink-muted">
                  Publica productos con variantes, precios con historial de revisiones y descuentos
                  programados.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-forest" strokeWidth={1.65} />
              <div>
                <p className="text-sm font-medium text-ink">Control de envíos y guías</p>
                <p className="text-xs text-ink-muted">
                  Actualiza guías de rastreo y estados de entrega directamente desde tu panel.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-[6px] border border-line bg-surface p-6 sm:p-8 lg:col-span-6">
          <div className="flex items-center gap-2.5 border-b border-line pb-4">
            <Store className="h-5 w-5 text-forest" strokeWidth={1.6} />
            <h2 className="font-editorial text-2xl font-normal text-ink">Registro fiscal</h2>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {errorMsg && (
              <div className="rounded-[4px] border border-[#F2C3C3] bg-[#FDF6F6] px-4 py-3 text-xs text-danger">
                {errorMsg}
              </div>
            )}

            <FormField
              label="RFC (Registro Federal de Contribuyentes)"
              htmlFor="seller_rfc"
              required
              hint="12 caracteres para persona moral o 13 para persona física."
            >
              <Input
                id="seller_rfc"
                maxLength={45}
                placeholder="MEGC950821ABC"
                value={rfc}
                onChange={(e) => setRfc(e.target.value.toUpperCase())}
                className="font-mono uppercase"
                required
              />
            </FormField>

            <div className="rounded-[4px] bg-canvas p-4 text-xs text-ink-muted">
              <p className="flex items-center gap-2 font-medium text-ink">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Activación inmediata
              </p>
              <p className="mt-1 leading-relaxed">
                Al completar este paso, podrás registrar almacenes y publicar tu primer producto al
                instante.
              </p>
            </div>

            <Button
              type="submit"
              variant="forest"
              size="lg"
              fullWidth
              loading={onboardingMutation.isPending}
            >
              Activar cuenta de vendedor
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
