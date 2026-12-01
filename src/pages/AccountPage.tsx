import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  CheckCircle2,
  CreditCard,
  Mail,
  MapPin,
  Plus,
  Smartphone,
  Store,
  User,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { userApi } from '@/api/services'
import {
  AddressFormModal,
  PaymentMethodFormModal,
} from '@/components/account/AccountModals'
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
import { formatDate } from '@/lib/format'

type AccountTab = 'profile' | 'addresses' | 'payments'

export function AccountPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = (searchParams.get('tab') as AccountTab | null) ?? 'profile'
  const { user, refreshUser } = useAuth()
  const toast = useToast()

  const [firstName, setFirstName] = useState(user?.first_name ?? '')
  const [lastName, setLastName] = useState(user?.last_name ?? '')
  const [birthday, setBirthday] = useState(user?.birthday ?? '')
  const [addressModalOpen, setAddressModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [attachModal, setAttachModal] = useState<'email' | 'phone' | null>(null)
  const [attachStep, setAttachStep] = useState<'input' | 'otp'>('input')
  const [attachEmail, setAttachEmail] = useState('')
  const [attachCountry, setAttachCountry] = useState('MX')
  const [attachPhone, setAttachPhone] = useState('')
  const [attachCode, setAttachCode] = useState('')
  const [attachBusy, setAttachBusy] = useState(false)
  const [attachError, setAttachError] = useState<string | null>(null)

  const openAttachModal = (kind: 'email' | 'phone') => {
    setAttachModal(kind)
    setAttachStep('input')
    setAttachEmail('')
    setAttachPhone('')
    setAttachCode('')
    setAttachError(null)
  }

  const handleAttachSendCode = async (e: FormEvent) => {
    e.preventDefault()
    setAttachError(null)
    setAttachBusy(true)
    try {
      if (attachModal === 'email') {
        const cleaned = attachEmail.trim().toLowerCase()
        await userApi.sendAttachEmailCode({ email: cleaned })
        setAttachEmail(cleaned)
      } else {
        const cleaned = attachPhone.replace(/\D/g, '')
        await userApi.sendAttachPhoneCode({ country_code: attachCountry, phone_number: cleaned })
        setAttachPhone(cleaned)
      }
      setAttachStep('otp')
      toast.success('Código enviado', 'Ingresa los 5 dígitos para confirmar.')
    } catch (err) {
      setAttachError(err instanceof ApiError ? err.message : 'No pudimos enviar el código.')
    } finally {
      setAttachBusy(false)
    }
  }

  const handleAttachVerify = async (e: FormEvent) => {
    e.preventDefault()
    setAttachError(null)
    if (attachCode.trim().length !== 5) {
      setAttachError('El código debe tener 5 dígitos.')
      return
    }
    setAttachBusy(true)
    try {
      if (attachModal === 'email') {
        await userApi.verifyAttachEmailCode({ email: attachEmail, code: attachCode.trim() })
        toast.success('Correo vinculado', `${attachEmail} quedó verificado en tu cuenta.`)
      } else {
        await userApi.verifyAttachPhoneCode({
          country_code: attachCountry,
          phone_number: attachPhone,
          code: attachCode.trim(),
        })
        toast.success('Teléfono vinculado', `${attachCountry} ${attachPhone} quedó verificado.`)
      }
      await refreshUser()
      setAttachModal(null)
    } catch (err) {
      setAttachError(err instanceof ApiError ? err.message : 'Código incorrecto o expirado.')
    } finally {
      setAttachBusy(false)
    }
  }

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name)
      setLastName(user.last_name)
      setBirthday(user.birthday ?? '')
    }
  }, [user])

  const {
    data: addresses = [],
    isLoading: loadingAddresses,
    isError: addressesError,
    error: addressesErrObj,
    refetch: refetchAddresses,
  } = useQuery({
    queryKey: ['user', 'addresses'],
    queryFn: userApi.getAddresses,
  })

  const {
    data: paymentMethods = [],
    isLoading: loadingPayments,
    isError: paymentsError,
    error: paymentsErrObj,
    refetch: refetchPayments,
  } = useQuery({
    queryKey: ['user', 'payment-methods'],
    queryFn: userApi.getPaymentMethods,
  })

  const updateProfileMutation = useMutation({
    mutationFn: userApi.updateMe,
    onSuccess: async () => {
      await refreshUser()
      toast.success('Perfil actualizado', 'Tus datos personales se guardaron correctamente.')
    },
    onError: (err) => {
      toast.error(
        'Error al actualizar perfil',
        err instanceof ApiError ? err.message : 'Intenta nuevamente.'
      )
    },
  })

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault()
    updateProfileMutation.mutate({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      birthday: birthday || undefined,
    })
  }

  const tabs: Array<{ id: AccountTab; label: string; icon: typeof User }> = [
    { id: 'profile', label: 'Perfil', icon: User },
    { id: 'addresses', label: `Direcciones (${addresses.length})`, icon: MapPin },
    { id: 'payments', label: `Métodos de pago (${paymentMethods.length})`, icon: CreditCard },
  ]

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
            Mi cuenta
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-ink sm:text-4xl">
            {user ? `${user.first_name} ${user.last_name}` : 'Configuración de cuenta'}
          </h1>
        </div>
        <Link to={user?.is_seller ? '/seller' : '/seller/onboarding'}>
          <Button variant="forest" size="sm">
            <Store className="h-4 w-4" strokeWidth={1.65} />
            {user?.is_seller ? 'Abrir Seller Center' : 'Convertirme en vendedor'}
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-1 border-b border-line">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSearchParams(tab.id === 'profile' ? {} : { tab: tab.id })}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm transition-colors ${
                active
                  ? 'border-ink font-medium text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.6} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleProfileSubmit}
            className="space-y-5 rounded-[6px] border border-line bg-surface p-6 lg:col-span-7"
          >
            <h2 className="font-editorial text-xl font-normal text-ink">Datos personales</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Nombre" htmlFor="prof_first" required>
                <Input
                  id="prof_first"
                  maxLength={45}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </FormField>
              <FormField label="Apellido" htmlFor="prof_last" required>
                <Input
                  id="prof_last"
                  maxLength={45}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </FormField>
            </div>
            <FormField label="Fecha de nacimiento" htmlFor="prof_bday">
              <Input
                id="prof_bday"
                type="date"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
              />
            </FormField>
            <div className="pt-2">
              <Button type="submit" loading={updateProfileMutation.isPending}>
                Guardar cambios
              </Button>
            </div>
          </form>

          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-[6px] border border-line bg-surface p-6">
              <h3 className="text-xs font-semibold tracking-wider text-ink uppercase">
                Identidad y cuenta
              </h3>
              <dl className="mt-4 space-y-3 text-xs">
                <div>
                  <dt className="text-ink-subtle">ID público</dt>
                  <dd className="mt-0.5 font-mono text-ink">{user?.public_id ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-ink-subtle">Correo electrónico</dt>
                  <dd className="mt-1 flex items-center justify-between gap-2">
                    {user?.email ? (
                      <span className="flex items-center gap-1.5 font-mono text-ink">
                        <span className="truncate">{user.email}</span>
                        {user.email_validated && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                        )}
                      </span>
                    ) : (
                      <>
                        <span className="text-ink-muted">Sin vincular</span>
                        <button
                          type="button"
                          onClick={() => openAttachModal('email')}
                          className="inline-flex items-center gap-1 font-medium text-terracotta hover:underline"
                        >
                          <Mail className="h-3 w-3" />
                          Vincular correo
                        </button>
                      </>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-subtle">Teléfono</dt>
                  <dd className="mt-1 flex items-center justify-between gap-2">
                    {user?.phone?.number ? (
                      <span className="flex items-center gap-1.5 font-mono text-ink">
                        <span>
                          {user.phone.country_code} {user.phone.number}
                        </span>
                        {user.phone.validated && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                        )}
                      </span>
                    ) : (
                      <>
                        <span className="text-ink-muted">Sin vincular</span>
                        <button
                          type="button"
                          onClick={() => openAttachModal('phone')}
                          className="inline-flex items-center gap-1 font-medium text-terracotta hover:underline"
                        >
                          <Smartphone className="h-3 w-3" />
                          Vincular teléfono
                        </button>
                      </>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-subtle">Miembro desde</dt>
                  <dd className="mt-0.5 text-ink">{formatDate(user?.created_at)}</dd>
                </div>
                <div className="border-t border-line pt-3">
                  <dt className="text-ink-subtle">Perfil de vendedor</dt>
                  <dd className="mt-1.5 flex items-center justify-between">
                    {user?.is_seller ? (
                      <>
                        <StatusBadge
                          label={`Activo · RFC ${user.seller_info?.rfc ?? ''}`}
                          tone="success"
                        />
                        <Link to="/seller" className="font-medium text-forest hover:underline">
                          Ir al panel
                        </Link>
                      </>
                    ) : (
                      <>
                        <StatusBadge label="Comprador" tone="neutral" />
                        <Link
                          to="/seller/onboarding"
                          className="font-medium text-terracotta hover:underline"
                        >
                          Activar vendedor
                        </Link>
                      </>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* Addresses Tab */}
      {activeTab === 'addresses' && (
        <div className="mt-8">
          <div className="mb-5 flex items-center justify-between">
            <p className="text-sm text-ink-muted">
              Direcciones registradas para envíos, facturación y almacenes.
            </p>
            <Button size="sm" onClick={() => setAddressModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Nueva dirección
            </Button>
          </div>

          {loadingAddresses ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="skeleton-shimmer h-32 rounded-[6px]" />
              <div className="skeleton-shimmer h-32 rounded-[6px]" />
            </div>
          ) : addressesError ? (
            <ErrorState
              title="No pudimos cargar tus direcciones"
              message={
                addressesErrObj instanceof ApiError
                  ? addressesErrObj.message
                  : 'Error al consultar el servicio de direcciones.'
              }
              onRetry={() => void refetchAddresses()}
            />
          ) : addresses.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-5 w-5" />}
              title="Sin direcciones registradas"
              description="Agrega tu primera dirección para agilizar tus compras y cotizaciones de envío."
              action={
                <Button onClick={() => setAddressModalOpen(true)}>Agregar dirección</Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="rounded-[6px] border border-line bg-surface p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">
                      {addr.street} {addr.ext_num}
                      {addr.int_num ? `, ${addr.int_num}` : ''}
                    </p>
                    <span className="font-mono text-[11px] text-ink-subtle">#{addr.id}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {addr.city}, {addr.state} · CP {addr.postal_code} ({addr.country_code})
                  </p>
                  {addr.comments && (
                    <p className="mt-2 text-xs text-ink-subtle">{addr.comments}</p>
                  )}
                  {addr.coordinates?.lat !== undefined && addr.coordinates?.lng !== undefined && (
                    <p className="mt-2 font-mono text-[11px] text-ink-subtle">
                      GPS: {addr.coordinates.lat}, {addr.coordinates.lng}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Payment Methods Tab */}
      {activeTab === 'payments' && (
        <div className="mt-8">
          <div className="mb-5 flex items-center justify-between">
            <p className="text-sm text-ink-muted">
              Métodos de pago tokenizados disponibles para tu checkout.
            </p>
            <Button size="sm" onClick={() => setPaymentModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Agregar método
            </Button>
          </div>

          {loadingPayments ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="skeleton-shimmer h-32 rounded-[6px]" />
              <div className="skeleton-shimmer h-32 rounded-[6px]" />
            </div>
          ) : paymentsError ? (
            <ErrorState
              title="No pudimos cargar tus métodos de pago"
              message={
                paymentsErrObj instanceof ApiError
                  ? paymentsErrObj.message
                  : 'Error al consultar el servicio de métodos de pago.'
              }
              onRetry={() => void refetchPayments()}
            />
          ) : paymentMethods.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="Sin métodos de pago"
              description="Registra una tarjeta o método tokenizado para completar tus compras en segundos."
              action={
                <Button onClick={() => setPaymentModalOpen(true)}>Agregar método de pago</Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {paymentMethods.map((pm) => (
                <div
                  key={pm.id}
                  className="rounded-[6px] border border-line bg-surface p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                      {pm.provider}
                    </span>
                    {pm.is_default && <StatusBadge label="Predeterminado" tone="info" />}
                  </div>
                  <p className="mt-2 text-base font-medium text-ink">
                    {pm.card_brand ?? pm.payment_type}
                    {pm.card_last_four ? ` •••• ${pm.card_last_four}` : ''}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs text-ink-subtle">
                    <span>
                      {pm.exp_month && pm.exp_year
                        ? `Exp. ${String(pm.exp_month).padStart(2, '0')}/${pm.exp_year}`
                        : pm.payment_type}
                    </span>
                    <span className="font-mono">Dir. #{pm.billing_address_id}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <AddressFormModal open={addressModalOpen} onClose={() => setAddressModalOpen(false)} />
      <PaymentMethodFormModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        addresses={addresses}
      />

      {/* Attach Email / Phone Verification Modal */}
      <Modal
        open={Boolean(attachModal)}
        onClose={() => setAttachModal(null)}
        title={attachModal === 'email' ? 'Vincular correo electrónico' : 'Vincular teléfono'}
        description={
          attachStep === 'input'
            ? 'Te enviaremos un código de 5 dígitos para verificar tu identidad.'
            : 'Ingresa el código de 5 dígitos que recibiste.'
        }
        maxWidth="max-w-md"
      >
        {attachError && (
          <div className="mb-4 rounded-[4px] border border-[#F2C3C3] bg-[#FDF6F6] px-3.5 py-2.5 text-xs text-danger">
            {attachError}
          </div>
        )}

        {attachStep === 'input' ? (
          <form onSubmit={handleAttachSendCode} className="space-y-4">
            {attachModal === 'email' ? (
              <FormField label="Correo electrónico" htmlFor="attach_email" required>
                <Input
                  id="attach_email"
                  type="email"
                  placeholder="tu@correo.com"
                  value={attachEmail}
                  onChange={(e) => setAttachEmail(e.target.value)}
                  required
                  autoFocus
                />
              </FormField>
            ) : (
              <div className="grid grid-cols-12 gap-3">
                <FormField label="País" htmlFor="attach_country" className="col-span-5">
                  <Select
                    id="attach_country"
                    value={attachCountry}
                    onChange={(e) => setAttachCountry(e.target.value)}
                  >
                    <option value="MX">México (+52)</option>
                    <option value="US">EE. UU. (+1)</option>
                    <option value="CO">Colombia (+57)</option>
                    <option value="ES">España (+34)</option>
                  </Select>
                </FormField>
                <FormField label="Número" htmlFor="attach_phone" required className="col-span-7">
                  <Input
                    id="attach_phone"
                    type="tel"
                    inputMode="numeric"
                    placeholder="5512345678"
                    value={attachPhone}
                    onChange={(e) => setAttachPhone(e.target.value)}
                    required
                    autoFocus
                  />
                </FormField>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAttachModal(null)}>
                Cancelar
              </Button>
              <Button type="submit" loading={attachBusy}>
                Enviar código
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleAttachVerify} className="space-y-4">
            <FormField label="Código de verificación (5 dígitos)" htmlFor="attach_otp" required>
              <Input
                id="attach_otp"
                inputMode="numeric"
                maxLength={5}
                placeholder="48291"
                value={attachCode}
                onChange={(e) => setAttachCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
                className="font-mono text-center text-lg tracking-[0.4em]"
                required
                autoFocus
              />
            </FormField>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  setAttachStep('input')
                  setAttachCode('')
                  setAttachError(null)
                }}
                className="text-xs text-ink-muted underline underline-offset-4 hover:text-ink"
              >
                Cambiar dato
              </button>
              <Button type="submit" loading={attachBusy}>
                Verificar y vincular
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
