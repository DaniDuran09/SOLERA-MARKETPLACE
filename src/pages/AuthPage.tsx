import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck, Smartphone } from 'lucide-react'
import { ApiError } from '@/api/client'
import { authApi } from '@/api/services'
import { Button, FormField, Input, Select } from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'

type AuthStep = 'phone' | 'otp' | 'register'

const COUNTRY_OPTIONS = [
  { code: 'MX', label: 'México (+52)' },
  { code: 'US', label: 'Estados Unidos (+1)' },
  { code: 'CO', label: 'Colombia (+57)' },
  { code: 'ES', label: 'España (+34)' },
  { code: 'AR', label: 'Argentina (+54)' },
  { code: 'CL', label: 'Chile (+56)' },
]

export function AuthPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, setSession } = useAuth()
  const toast = useToast()

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/'

  const [step, setStep] = useState<AuthStep>('phone')
  const [countryCode, setCountryCode] = useState('MX')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [onboardingToken, setOnboardingToken] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [birthday, setBirthday] = useState('')

  const [expiresIn, setExpiresIn] = useState(0)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true })
    }
  }, [isAuthenticated, navigate, redirectTo])

  useEffect(() => {
    if (expiresIn <= 0) return
    const timer = window.setInterval(() => {
      setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [expiresIn])

  const handleSendCode = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    const cleaned = phoneNumber.replace(/\D/g, '')
    if (cleaned.length < 8) {
      setErrorMsg('Ingresa un número telefónico válido (al menos 8 dígitos).')
      return
    }

    setLoading(true)
    try {
      const res = await authApi.sendPhoneCode({
        country_code: countryCode,
        phone_number: cleaned,
      })
      setPhoneNumber(cleaned)
      setExpiresIn(res.expires_in_seconds ?? 300)
      setStep('otp')
      toast.success('Código enviado', res.message ?? 'Revisa tu SMS o WhatsApp.')
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'No pudimos enviar el código.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyCode = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    const cleanedCode = otpCode.trim()
    if (cleanedCode.length !== 5) {
      setErrorMsg('El código de verificación debe tener exactamente 5 dígitos.')
      return
    }

    setLoading(true)
    try {
      const res = await authApi.verifyPhoneCode({
        country_code: countryCode,
        phone_number: phoneNumber,
        code: cleanedCode,
      })

      if (res.is_new_user) {
        if (!res.onboarding_token) {
          setErrorMsg('El servidor no devolvió un token de registro. Intenta nuevamente.')
          return
        }
        setOnboardingToken(res.onboarding_token)
        setStep('register')
      } else if (res.access_token) {
        await setSession(res.access_token, res.user)
        toast.success('Bienvenido de vuelta', 'Has iniciado sesión correctamente.')
        navigate(redirectTo, { replace: true })
      } else {
        setErrorMsg('Respuesta inesperada del servidor de autenticación.')
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Código incorrecto o expirado.')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('Nombre y apellido son obligatorios.')
      return
    }

    setLoading(true)
    try {
      const res = await authApi.register({
        onboarding_token: onboardingToken,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        birthday: birthday || null,
      })
      if (res.access_token) {
        await setSession(res.access_token, res.user)
        toast.success('Cuenta creada', `Bienvenido a SOLERA, ${firstName.trim()}.`)
        navigate(redirectTo, { replace: true })
      } else {
        setErrorMsg('No se recibió el token de acceso tras el registro.')
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'No pudimos completar tu registro.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-12">
      {/* Editorial Left Column */}
      <div className="hidden flex-col justify-between bg-ink p-12 text-surface lg:col-span-5 lg:flex">
        <div>
          <Link to="/" className="font-editorial text-2xl font-medium tracking-[-0.03em]">
            SOLERA
          </Link>
        </div>

        <div className="max-w-md space-y-6">
          <p className="text-xs tracking-[0.2em] text-[#D99B84] uppercase">
            Acceso sin contraseñas
          </p>
          <h1 className="font-editorial text-4xl font-light leading-[1.15] text-surface">
            Compra con confianza, rastrea cada envío y vende desde un solo lugar.
          </h1>
          <p className="text-sm leading-relaxed text-surface/70">
            Verificamos tu identidad mediante un código único enviado a tu teléfono. Sin contraseñas
            que recordar, respaldado por sesiones seguras.
          </p>
          <div className="space-y-3 border-t border-white/10 pt-6 text-xs text-surface/75">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#D99B84]" strokeWidth={1.6} />
              <span>Acceso seguro con código de verificación de 5 dígitos</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#D99B84]" strokeWidth={1.6} />
              <span>Carrito sincronizado, checkout multi-vendedor y Seller Center</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-surface/45">© {new Date().getFullYear()} SOLERA Commerce</p>
      </div>

      {/* Form Right Column */}
      <div className="flex flex-col justify-center px-4 py-12 sm:px-8 lg:col-span-7 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <Link
            to="/"
            className="mb-10 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Volver al marketplace
          </Link>

          {/* Step indicators */}
          <div className="mb-8 flex items-center gap-2 text-[11px] font-medium tracking-wider uppercase">
            <span className={step === 'phone' ? 'text-terracotta' : 'text-ink-subtle'}>
              01. Teléfono
            </span>
            <span className="text-line-strong">/</span>
            <span className={step === 'otp' ? 'text-terracotta' : 'text-ink-subtle'}>
              02. Verificación
            </span>
            <span className="text-line-strong">/</span>
            <span className={step === 'register' ? 'text-terracotta' : 'text-ink-subtle'}>
              03. Perfil
            </span>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-6 rounded-[4px] border border-[#F2C3C3] bg-[#FDF6F6] px-4 py-3 text-xs leading-relaxed text-danger"
            >
              {errorMsg}
            </div>
          )}

          {step === 'phone' && (
            <form onSubmit={handleSendCode} className="space-y-5 animate-fade-in">
              <div>
                <h2 className="font-editorial text-3xl font-normal text-ink">
                  Ingresa con tu teléfono
                </h2>
                <p className="mt-2 text-sm text-ink-muted">
                  Te enviaremos un código de 5 dígitos por SMS o WhatsApp para iniciar sesión o
                  crear tu cuenta.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <FormField label="País" htmlFor="country_code" className="sm:col-span-5">
                  <Select
                    id="country_code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField
                  label="Número celular"
                  htmlFor="phone_number"
                  required
                  className="sm:col-span-7"
                >
                  <Input
                    id="phone_number"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="5512345678"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    required
                  />
                </FormField>
              </div>

              <Button type="submit" size="lg" fullWidth loading={loading}>
                <Smartphone className="h-4 w-4" strokeWidth={1.65} />
                Enviar código de verificación
              </Button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyCode} className="space-y-5 animate-fade-in">
              <div>
                <h2 className="font-editorial text-3xl font-normal text-ink">
                  Verifica tu código
                </h2>
                <p className="mt-2 text-sm text-ink-muted">
                  Enviamos un código de 5 dígitos a{' '}
                  <span className="font-mono font-medium text-ink">
                    {countryCode} {phoneNumber}
                  </span>
                  .
                </p>
              </div>

              <FormField
                label="Código OTP (5 dígitos)"
                htmlFor="otp_code"
                required
                hint={
                  expiresIn > 0
                    ? `Expira en ${Math.floor(expiresIn / 60)}:${String(expiresIn % 60).padStart(2, '0')}`
                    : 'El código anterior expiró; puedes solicitar uno nuevo.'
                }
              >
                <Input
                  id="otp_code"
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="48291"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
                  className="font-mono text-center text-lg tracking-[0.45em]"
                  autoFocus
                  required
                />
              </FormField>

              <Button type="submit" size="lg" fullWidth loading={loading}>
                Verificar y continuar
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone')
                    setOtpCode('')
                    setErrorMsg(null)
                  }}
                  className="text-ink-muted underline underline-offset-4 hover:text-ink"
                >
                  Cambiar número
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={(e) => void handleSendCode(e)}
                  className="font-medium text-terracotta hover:text-terracotta-dark disabled:opacity-50"
                >
                  Reenviar código
                </button>
              </div>
            </form>
          )}

          {step === 'register' && (
            <form onSubmit={handleRegister} className="space-y-5 animate-fade-in">
              <div>
                <h2 className="font-editorial text-3xl font-normal text-ink">
                  Completa tu perfil
                </h2>
                <p className="mt-2 text-sm text-ink-muted">
                  Es tu primera vez en SOLERA. Cuéntanos tu nombre para personalizar tu cuenta.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Nombre" htmlFor="first_name" required>
                  <Input
                    id="first_name"
                    maxLength={45}
                    placeholder="Carlos"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                    autoFocus
                  />
                </FormField>

                <FormField label="Apellido" htmlFor="last_name" required>
                  <Input
                    id="last_name"
                    maxLength={45}
                    placeholder="Mendoza"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </FormField>
              </div>

              <FormField
                label="Fecha de nacimiento"
                htmlFor="birthday"
                hint="Opcional. Formato AAAA-MM-DD."
              >
                <Input
                  id="birthday"
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                />
              </FormField>

              <Button type="submit" size="lg" fullWidth loading={loading}>
                Crear cuenta y entrar
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
