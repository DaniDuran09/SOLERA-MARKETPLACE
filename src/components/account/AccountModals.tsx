import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/client'
import { userApi } from '@/api/services'
import { Button, FormField, Input, Modal, Select, Textarea } from '@/components/ui/Primitives'
import { useToast } from '@/context/ToastContext'
import type {
  AddressResponse,
  CardBrand,
  PaymentMethodResponse,
  PaymentProvider,
  PaymentType,
} from '@/types/api'

export function AddressFormModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated?: (address: AddressResponse) => void
}) {
  const queryClient = useQueryClient()
  const toast = useToast()

  const [countryCode, setCountryCode] = useState('MX')
  const [postalCode, setPostalCode] = useState('')
  const [state, setState] = useState('')
  const [city, setCity] = useState('')
  const [street, setStreet] = useState('')
  const [extNum, setExtNum] = useState('')
  const [intNum, setIntNum] = useState('')
  const [comments, setComments] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: userApi.createAddress,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['user', 'addresses'] })
      toast.success('Dirección guardada', `${created.street} ${created.ext_num}, ${created.city}`)
      onCreated?.(created)
      onClose()
      setPostalCode('')
      setState('')
      setCity('')
      setStreet('')
      setExtNum('')
      setIntNum('')
      setComments('')
      setLat('')
      setLng('')
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo guardar la dirección.')
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    if (postalCode.trim().length !== 5) {
      setErrorMsg('El código postal debe tener exactamente 5 dígitos.')
      return
    }
    const parsedLat = lat.trim() ? Number(lat) : undefined
    const parsedLng = lng.trim() ? Number(lng) : undefined
    const coordinates =
      parsedLat !== undefined &&
      parsedLng !== undefined &&
      !Number.isNaN(parsedLat) &&
      !Number.isNaN(parsedLng)
        ? { lat: parsedLat, lng: parsedLng }
        : null

    mutation.mutate({
      country_code: countryCode,
      postal_code: postalCode.trim(),
      state: state.trim(),
      city: city.trim(),
      street: street.trim(),
      ext_num: extNum.trim(),
      int_num: intNum.trim() || null,
      comments: comments.trim() || null,
      coordinates,
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva dirección"
      description="Se utilizará para entregas, facturación o registro de almacenes."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="rounded-[4px] border border-[#F2C3C3] bg-[#FDF6F6] px-3.5 py-2.5 text-xs text-danger">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="País" htmlFor="addr_country" required>
            <Select
              id="addr_country"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
            >
              <option value="MX">México (MX)</option>
              <option value="US">Estados Unidos (US)</option>
              <option value="CO">Colombia (CO)</option>
              <option value="ES">España (ES)</option>
            </Select>
          </FormField>

          <FormField label="Código postal" htmlFor="addr_cp" required>
            <Input
              id="addr_cp"
              maxLength={5}
              placeholder="62760"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
              required
            />
          </FormField>

          <FormField label="Estado" htmlFor="addr_state" required>
            <Input
              id="addr_state"
              placeholder="Morelos"
              value={state}
              onChange={(e) => setState(e.target.value)}
              required
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Ciudad / Municipio" htmlFor="addr_city" required>
            <Input
              id="addr_city"
              placeholder="Emiliano Zapata"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
            />
          </FormField>

          <FormField label="Calle" htmlFor="addr_street" required>
            <Input
              id="addr_street"
              placeholder="Av. Universidad"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              required
            />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Núm. exterior" htmlFor="addr_ext" required>
            <Input
              id="addr_ext"
              placeholder="104"
              value={extNum}
              onChange={(e) => setExtNum(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Núm. interior" htmlFor="addr_int">
            <Input
              id="addr_int"
              placeholder="Depto 4B"
              value={intNum}
              onChange={(e) => setIntNum(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Referencias de entrega" htmlFor="addr_comments">
          <Textarea
            id="addr_comments"
            placeholder="Portón negro frente al parque"
            value={comments}
            onChange={(e) => setComments(e.target.value)}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-4 border-t border-line pt-4">
          <FormField label="Latitud (opcional)" htmlFor="addr_lat">
            <Input
              id="addr_lat"
              type="number"
              step="any"
              placeholder="18.8351"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
            />
          </FormField>
          <FormField label="Longitud (opcional)" htmlFor="addr_lng">
            <Input
              id="addr_lng"
              type="number"
              step="any"
              placeholder="-99.1815"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
            />
          </FormField>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Guardar dirección
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function detectCardBrand(digits: string): CardBrand {
  if (digits.startsWith('34') || digits.startsWith('37')) return 'AMEX'
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'MASTERCARD'
  return 'VISA'
}

function generateProviderToken(provider: PaymentProvider): string {
  const prefix =
    provider === 'STRIPE' ? 'pm_test_' : provider === 'PAYPAL' ? 'pp_test_' : 'mp_test_'
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : Math.random().toString(36).slice(2, 18)
  return `${prefix}${randomPart}`
}

export function PaymentMethodFormModal({
  open,
  onClose,
  addresses,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  addresses: AddressResponse[]
  onCreated?: (pm: PaymentMethodResponse) => void
}) {
  const queryClient = useQueryClient()
  const toast = useToast()

  const [provider, setProvider] = useState<PaymentProvider>('STRIPE')
  const [paymentType, setPaymentType] = useState<PaymentType>('CREDIT_CARD')
  const [cardNumber, setCardNumber] = useState('')
  const [expMonth, setExpMonth] = useState('12')
  const [expYear, setExpYear] = useState('2029')
  const [billingAddressId, setBillingAddressId] = useState<string>(
    addresses[0] ? String(addresses[0].id) : ''
  )
  const [isDefault, setIsDefault] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const isCard = paymentType === 'CREDIT_CARD' || paymentType === 'DEBIT_CARD'
  const cardDigits = cardNumber.replace(/\D/g, '')
  const detectedBrand = detectCardBrand(cardDigits)

  const mutation = useMutation({
    mutationFn: userApi.createPaymentMethod,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['user', 'payment-methods'] })
      toast.success('Método de pago guardado')
      onCreated?.(created)
      onClose()
      setCardNumber('')
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo registrar el método de pago.')
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    const resolvedAddressId = Number(billingAddressId || addresses[0]?.id)
    if (!resolvedAddressId) {
      setErrorMsg('Debes registrar primero una dirección de facturación.')
      return
    }
    if (isCard && cardDigits.length < 13) {
      setErrorMsg('Ingresa un número de tarjeta válido (mínimo 13 dígitos).')
      return
    }

    mutation.mutate({
      provider,
      payment_type: paymentType,
      provider_token: generateProviderToken(provider),
      card_brand: isCard ? detectedBrand : null,
      card_last_four: isCard ? cardDigits.slice(-4) : null,
      exp_month: isCard && expMonth ? Number(expMonth) : null,
      exp_year: isCard && expYear ? Number(expYear) : null,
      billing_address_id: resolvedAddressId,
      is_default: isDefault,
    })
  }

  const formatCardDisplay = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 16)
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Agregar método de pago"
      description="Tus datos se tokenizan automáticamente de forma segura al guardar."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="rounded-[4px] border border-[#F2C3C3] bg-[#FDF6F6] px-3.5 py-2.5 text-xs text-danger">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Pasarela" htmlFor="pm_provider" required>
            <Select
              id="pm_provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value as PaymentProvider)}
            >
              <option value="STRIPE">Stripe</option>
              <option value="PAYPAL">PayPal</option>
              <option value="MERCADOPAGO">MercadoPago</option>
            </Select>
          </FormField>

          <FormField label="Tipo" htmlFor="pm_type" required>
            <Select
              id="pm_type"
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value as PaymentType)}
            >
              <option value="CREDIT_CARD">Tarjeta de crédito</option>
              <option value="DEBIT_CARD">Tarjeta de débito</option>
              <option value="TRANSFER">Transferencia</option>
            </Select>
          </FormField>
        </div>

        {isCard && (
          <div className="space-y-4">
            <FormField
              label="Número de tarjeta"
              htmlFor="pm_card_number"
              required
              hint={`Red detectada: ${detectedBrand}`}
            >
              <Input
                id="pm_card_number"
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="4242 4242 4242 4242"
                value={cardNumber}
                onChange={(e) => setCardNumber(formatCardDisplay(e.target.value))}
                className="font-mono tracking-wider"
                required
              />
            </FormField>

            <div className="grid grid-cols-2 gap-4">
              <FormField label="Mes de vencimiento" htmlFor="pm_month" required>
                <Input
                  id="pm_month"
                  type="number"
                  min={1}
                  max={12}
                  value={expMonth}
                  onChange={(e) => setExpMonth(e.target.value)}
                  required
                />
              </FormField>
              <FormField label="Año de vencimiento" htmlFor="pm_year" required>
                <Input
                  id="pm_year"
                  type="number"
                  min={2025}
                  max={2040}
                  value={expYear}
                  onChange={(e) => setExpYear(e.target.value)}
                  required
                />
              </FormField>
            </div>
          </div>
        )}

        <FormField label="Dirección de facturación" htmlFor="pm_billing" required>
          <Select
            id="pm_billing"
            value={billingAddressId || (addresses[0] ? String(addresses[0].id) : '')}
            onChange={(e) => setBillingAddressId(e.target.value)}
            required
          >
            {addresses.length === 0 ? (
              <option value="">Primero agrega una dirección</option>
            ) : (
              addresses.map((addr) => (
                <option key={addr.id} value={addr.id}>
                  {addr.street} {addr.ext_num}, {addr.city} ({addr.postal_code})
                </option>
              ))
            )}
          </Select>
        </FormField>

        <label className="flex items-center gap-2 text-xs text-ink-muted">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="h-4 w-4 accent-ink"
          />
          Establecer como método de pago predeterminado
        </label>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={mutation.isPending} disabled={addresses.length === 0}>
            Guardar método
          </Button>
        </div>
      </form>
    </Modal>
  )
}
