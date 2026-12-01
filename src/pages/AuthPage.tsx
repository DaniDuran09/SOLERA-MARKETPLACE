import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { ApiError } from '@/api/client'
import { authApi } from '@/api/services'
import { Button, FormField, Input, Select } from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import type { OAuthProvider } from '@/types/api'

type AuthMode = 'login' | 'register' | 'forgot'
type ContactChannel = 'email' | 'phone'
type RegisterStep = 'contact' | 'otp' | 'profile'
type ForgotStep = 'contact' | 'otp' | 'new_password'

const COUNTRY_OPTIONS = [
  { code: 'MX', label: 'México (+52)' },
  { code: 'US', label: 'Estados Unidos (+1)' },
  { code: 'CO', label: 'Colombia (+57)' },
  { code: 'ES', label: 'España (+34)' },
  { code: 'AR', label: 'Argentina (+54)' },
  { code: 'CL', label: 'Chile (+56)' },
]

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.94H1.3v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.3A7.2 7.2 0 0 1 4.92 12c0-.8.14-1.58.38-2.3V6.6H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.4l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.6l4 3.1c.94-2.83 3.58-4.94 6.7-4.94z"
      />
    </svg>
  )
}

function GitHubIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"
      />
    </svg>
  )
}

export function AuthPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, setSession } = useAuth()
  const toast = useToast()

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/'

  const [mode, setMode] = useState<AuthMode>('login')
  const [channel, setChannel] = useState<ContactChannel>('email')
  const [registerStep, setRegisterStep] = useState<RegisterStep>('contact')
  const [forgotStep, setForgotStep] = useState<ForgotStep>('contact')

  // Forgot password state
  const [resetOtp, setResetOtp] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('')

  // Shared contact fields
  const [email, setEmail] = useState('')
  const [countryCode, setCountryCode] = useState('MX')
  const [phoneNumber, setPhoneNumber] = useState('')

  // Login password
  const [loginPassword, setLoginPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Register OTP + profile
  const [otpCode, setOtpCode] = useState('')
  const [onboardingToken, setOnboardingToken] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('')
  const [optionalEmail, setOptionalEmail] = useState('')
  const [birthday, setBirthday] = useState('')

  const [expiresIn, setExpiresIn] = useState(0)
  const [loading, setLoading] = useState(false)
  const [oauthLoading, setOauthLoading] = useState<OAuthProvider | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [alreadyRegistered, setAlreadyRegistered] = useState(false)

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

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    setErrorMsg(null)
    setAlreadyRegistered(false)
    if (nextMode === 'register') {
      setRegisterStep('contact')
      setOtpCode('')
    }
    if (nextMode === 'forgot') {
      setForgotStep('contact')
      setResetOtp('')
      setResetToken('')
      setNewPassword('')
      setNewPasswordConfirm('')
    }
  }

  // ==========================================
  // LOGIN (POST /auth/login)
  // ==========================================
  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setAlreadyRegistered(false)

    if (!loginPassword) {
      setErrorMsg('Ingresa tu contraseña.')
      return
    }

    const payload =
      channel === 'email'
        ? { email: email.trim().toLowerCase(), password: loginPassword }
        : {
            country_code: countryCode,
            phone_number: phoneNumber.replace(/\D/g, ''),
            password: loginPassword,
          }

    if (channel === 'email' && !payload.email) {
      setErrorMsg('Ingresa un correo electrónico válido.')
      return
    }
    if (channel === 'phone' && (!payload.phone_number || payload.phone_number.length < 8)) {
      setErrorMsg('Ingresa un número telefónico válido (al menos 8 dígitos).')
      return
    }

    setLoading(true)
    try {
      const res = await authApi.login(payload)
      if (!res.access_token) {
        setErrorMsg('No se recibió token de acceso del servidor.')
        return
      }
      await setSession(res.access_token, res.user)
      toast.success('Sesión iniciada', 'Bienvenido de vuelta a SOLERA.')
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Credenciales incorrectas. Verifica tus datos.'
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================
  // OAUTH 2.0 (GOOGLE / GITHUB)
  // ==========================================
  const handleOAuth = async (provider: OAuthProvider) => {
    setErrorMsg(null)
    setOauthLoading(provider)
    try {
      const redirectUri = `${window.location.origin}/auth/${provider}/callback`
      const res = await authApi.getOAuthUrl(provider, redirectUri)
      sessionStorage.setItem(`solera_oauth_redirect_${provider}`, redirectTo)
      window.location.href = res.authorization_url
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : `No se pudo iniciar la autenticación con ${provider}.`
      )
      setOauthLoading(null)
    }
  }

  // ==========================================
  // FORGOT PASSWORD (3 STEPS: FORGOT -> VERIFY -> RESET)
  // ==========================================
  const handleForgotSendCode = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const payload =
      channel === 'email'
        ? { email: email.trim().toLowerCase() }
        : { country_code: countryCode, phone_number: phoneNumber.replace(/\D/g, '') }

    if (channel === 'email' && !payload.email?.includes('@')) {
      setErrorMsg('Ingresa un correo electrónico válido.')
      return
    }
    if (channel === 'phone' && (!payload.phone_number || payload.phone_number.length < 8)) {
      setErrorMsg('Ingresa un número telefónico válido (al menos 8 dígitos).')
      return
    }

    setLoading(true)
    try {
      const res = await authApi.forgotPassword(payload)
      if (channel === 'email' && payload.email) setEmail(payload.email)
      if (channel === 'phone' && payload.phone_number) setPhoneNumber(payload.phone_number)
      setExpiresIn(res.expires_in_seconds ?? 300)
      setForgotStep('otp')
      toast.success(
        'Código enviado',
        res.message ?? 'Si tu cuenta existe, recibirás un código de 5 dígitos.'
      )
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'No pudimos enviar el código.')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotVerifyCode = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    const cleanedCode = resetOtp.trim()
    if (cleanedCode.length !== 5) {
      setErrorMsg('El código debe tener exactamente 5 dígitos.')
      return
    }

    setLoading(true)
    try {
      const res = await authApi.verifyPasswordReset(
        channel === 'email'
          ? { email, code: cleanedCode }
          : { country_code: countryCode, phone_number: phoneNumber, code: cleanedCode }
      )
      setResetToken(res.reset_token)
      setForgotStep('new_password')
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Código incorrecto o expirado.')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    if (newPassword.length < 8) {
      setErrorMsg('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (newPassword !== newPasswordConfirm) {
      setErrorMsg('Las contraseñas no coinciden.')
      return
    }

    setLoading(true)
    try {
      await authApi.resetPassword({
        reset_token: resetToken,
        new_password: newPassword,
      })
      toast.success('Contraseña actualizada', 'Ya puedes iniciar sesión con tu nueva contraseña.')
      setLoginPassword('')
      switchMode('login')
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'No pudimos actualizar tu contraseña.')
    } finally {
      setLoading(false)
    }
  }

  // ==========================================
  // REGISTER STEP 1: SEND OTP (EMAIL OR PHONE)
  // ==========================================
  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setAlreadyRegistered(false)

    setLoading(true)
    try {
      if (channel === 'email') {
        const cleanedEmail = email.trim().toLowerCase()
        if (!cleanedEmail.includes('@')) {
          setErrorMsg('Ingresa un correo electrónico válido.')
          setLoading(false)
          return
        }
        const res = await authApi.sendEmailCode({ email: cleanedEmail })
        setEmail(cleanedEmail)
        setExpiresIn(res.expires_in_seconds ?? 300)
        setRegisterStep('otp')
        toast.success('Código enviado', res.message ?? 'Revisa tu bandeja de entrada.')
      } else {
        const cleanedPhone = phoneNumber.replace(/\D/g, '')
        if (cleanedPhone.length < 8) {
          setErrorMsg('Ingresa un número telefónico válido (al menos 8 dígitos).')
          setLoading(false)
          return
        }
        const res = await authApi.sendPhoneCode({
          country_code: countryCode,
          phone_number: cleanedPhone,
        })
        setPhoneNumber(cleanedPhone)
        setExpiresIn(res.expires_in_seconds ?? 300)
        setRegisterStep('otp')
        toast.success('Código enviado', res.message ?? 'Revisa tu SMS.')
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setAlreadyRegistered(true)
      }
      setErrorMsg(err instanceof ApiError ? err.message : 'No pudimos enviar el código.')
    } finally {
      setLoading(false)
    }
  }

  // ==========================================
  // REGISTER STEP 2: VERIFY OTP -> onboarding_token
  // ==========================================
  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setAlreadyRegistered(false)

    const cleanedCode = otpCode.trim()
    if (cleanedCode.length !== 5) {
      setErrorMsg('El código de verificación debe tener exactamente 5 dígitos.')
      return
    }

    setLoading(true)
    try {
      const res =
        channel === 'email'
          ? await authApi.verifyEmailCode({ email, code: cleanedCode })
          : await authApi.verifyPhoneCode({
              country_code: countryCode,
              phone_number: phoneNumber,
              code: cleanedCode,
            })

      if (!res.onboarding_token) {
        setErrorMsg('No se recibió el token de registro. Solicita un nuevo código.')
        return
      }
      setOnboardingToken(res.onboarding_token)
      setRegisterStep('profile')
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setAlreadyRegistered(true)
      }
      setErrorMsg(err instanceof ApiError ? err.message : 'Código incorrecto o expirado.')
    } finally {
      setLoading(false)
    }
  }

  // ==========================================
  // REGISTER STEP 3: COMPLETE PROFILE + PASSWORD
  // ==========================================
  const handleRegister = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('Nombre y apellido son obligatorios.')
      return
    }
    if (regPassword.length < 8) {
      setErrorMsg('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (regPassword !== regPasswordConfirm) {
      setErrorMsg('Las contraseñas no coinciden.')
      return
    }

    setLoading(true)
    try {
      const res = await authApi.register({
        onboarding_token: onboardingToken,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        password: regPassword,
        email: channel === 'phone' && optionalEmail.trim() ? optionalEmail.trim() : null,
        birthday: birthday || null,
      })

      if (!res.access_token) {
        setErrorMsg('No se recibió el token de acceso tras el registro.')
        return
      }
      await setSession(res.access_token, res.user)
      toast.success('Cuenta creada', `Bienvenido a SOLERA, ${firstName.trim()}.`)
      navigate(redirectTo, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setAlreadyRegistered(true)
      }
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
            Comercio directo y verificado
          </p>
          <h1 className="font-editorial text-4xl font-light leading-[1.15] text-surface">
            Compra con confianza, conversa con vendedores y gestiona cada envío desde un solo lugar.
          </h1>
          <p className="text-sm leading-relaxed text-surface/70">
            Inicia sesión con tu correo o teléfono y contraseña, o crea una cuenta verificada en
            menos de un minuto.
          </p>
          <div className="space-y-3 border-t border-white/10 pt-6 text-xs text-surface/75">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#D99B84]" strokeWidth={1.6} />
              <span>Registro verificado por SMS o correo electrónico</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#D99B84]" strokeWidth={1.6} />
              <span>Checkout multi-vendedor, mensajería directa y Seller Center</span>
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
            className="mb-8 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Volver al marketplace
          </Link>

          {/* Mode Switcher: Login vs Register */}
          <div className="mb-7 grid grid-cols-2 rounded-[4px] border border-line bg-stone/60 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-[3px] py-2 text-xs font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(24,23,21,0.06)]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-[3px] py-2 text-xs font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(24,23,21,0.06)]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Crear cuenta
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-6 rounded-[4px] border border-[#F2C3C3] bg-[#FDF6F6] px-4 py-3 text-xs leading-relaxed text-danger"
            >
              <p>{errorMsg}</p>
              {alreadyRegistered && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="mt-2 font-semibold text-ink underline underline-offset-4 hover:text-terracotta"
                >
                  Ir a iniciar sesión →
                </button>
              )}
            </div>
          )}

          {/* ================= LOGIN MODE ================= */}
          {mode === 'login' && (
            <div className="space-y-6 animate-fade-in">
              <div>
                <h2 className="font-editorial text-3xl font-normal text-ink">
                  Bienvenido de vuelta
                </h2>
                <p className="mt-1.5 text-sm text-ink-muted">
                  Ingresa con tu correo electrónico o número de teléfono y contraseña.
                </p>
              </div>

              {/* Channel Toggle */}
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setChannel('email')}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 transition-colors ${
                    channel === 'email'
                      ? 'border-ink bg-ink text-surface font-medium'
                      : 'border-line bg-surface text-ink-muted hover:border-ink hover:text-ink'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  Correo
                </button>
                <button
                  type="button"
                  onClick={() => setChannel('phone')}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 transition-colors ${
                    channel === 'phone'
                      ? 'border-ink bg-ink text-surface font-medium'
                      : 'border-line bg-surface text-ink-muted hover:border-ink hover:text-ink'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Teléfono
                </button>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                {channel === 'email' ? (
                  <FormField label="Correo electrónico" htmlFor="login_email" required>
                    <Input
                      id="login_email"
                      type="email"
                      autoComplete="email"
                      placeholder="tu@correo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </FormField>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <FormField label="País" htmlFor="login_country" className="sm:col-span-5">
                      <Select
                        id="login_country"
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
                      label="Teléfono"
                      htmlFor="login_phone"
                      required
                      className="sm:col-span-7"
                    >
                      <Input
                        id="login_phone"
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
                )}

                <FormField label="Contraseña" htmlFor="login_password" required>
                  <div className="relative">
                    <Input
                      id="login_password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Tu contraseña"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-subtle hover:text-ink"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </FormField>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs text-ink-muted underline underline-offset-4 transition-colors hover:text-terracotta"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>

                <Button type="submit" size="lg" fullWidth loading={loading}>
                  <Lock className="h-4 w-4" strokeWidth={1.65} />
                  Iniciar sesión
                </Button>
              </form>

              {/* OAuth Divider & Buttons */}
              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-line" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                  <span className="bg-canvas px-3 text-ink-subtle">O continúa con</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  loading={oauthLoading === 'google'}
                  disabled={Boolean(oauthLoading)}
                  onClick={() => void handleOAuth('google')}
                >
                  {oauthLoading !== 'google' && <GoogleIcon />}
                  Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  loading={oauthLoading === 'github'}
                  disabled={Boolean(oauthLoading)}
                  onClick={() => void handleOAuth('github')}
                >
                  {oauthLoading !== 'github' && <GitHubIcon />}
                  GitHub
                </Button>
              </div>
            </div>
          )}

          {/* ================= REGISTER MODE (OTP -> PROFILE + PASSWORD) ================= */}
          {mode === 'register' && (
            <div className="space-y-5 animate-fade-in">
              {/* Step Indicator */}
              <div className="flex items-center gap-2 text-[11px] font-medium tracking-wider uppercase">
                <span className={registerStep === 'contact' ? 'text-terracotta' : 'text-ink-subtle'}>
                  01. Contacto
                </span>
                <span className="text-line-strong">/</span>
                <span className={registerStep === 'otp' ? 'text-terracotta' : 'text-ink-subtle'}>
                  02. Verificación
                </span>
                <span className="text-line-strong">/</span>
                <span className={registerStep === 'profile' ? 'text-terracotta' : 'text-ink-subtle'}>
                  03. Cuenta
                </span>
              </div>

              {registerStep === 'contact' && (
                <form onSubmit={handleSendOtp} className="space-y-5">
                  <div>
                    <h2 className="font-editorial text-3xl font-normal text-ink">
                      Crea tu cuenta
                    </h2>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Verifica tu correo o teléfono con un código de 5 dígitos para comenzar.
                    </p>
                  </div>

                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setChannel('email')}
                      className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 transition-colors ${
                        channel === 'email'
                          ? 'border-ink bg-ink text-surface font-medium'
                          : 'border-line bg-surface text-ink-muted hover:border-ink hover:text-ink'
                      }`}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Por correo
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel('phone')}
                      className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 transition-colors ${
                        channel === 'phone'
                          ? 'border-ink bg-ink text-surface font-medium'
                          : 'border-line bg-surface text-ink-muted hover:border-ink hover:text-ink'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      Por SMS
                    </button>
                  </div>

                  {channel === 'email' ? (
                    <FormField label="Correo electrónico" htmlFor="reg_email" required>
                      <Input
                        id="reg_email"
                        type="email"
                        autoComplete="email"
                        placeholder="tu@correo.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </FormField>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                      <FormField label="País" htmlFor="reg_country" className="sm:col-span-5">
                        <Select
                          id="reg_country"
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
                        htmlFor="reg_phone"
                        required
                        className="sm:col-span-7"
                      >
                        <Input
                          id="reg_phone"
                          type="tel"
                          inputMode="numeric"
                          placeholder="5512345678"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          required
                        />
                      </FormField>
                    </div>
                  )}

                  <Button type="submit" size="lg" fullWidth loading={loading}>
                    Enviar código de verificación
                    <ArrowRight className="h-4 w-4" />
                  </Button>

                  <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-line" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                      <span className="bg-canvas px-3 text-ink-subtle">O regístrate con</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      loading={oauthLoading === 'google'}
                      disabled={Boolean(oauthLoading)}
                      onClick={() => void handleOAuth('google')}
                    >
                      {oauthLoading !== 'google' && <GoogleIcon />}
                      Google
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      loading={oauthLoading === 'github'}
                      disabled={Boolean(oauthLoading)}
                      onClick={() => void handleOAuth('github')}
                    >
                      {oauthLoading !== 'github' && <GitHubIcon />}
                      GitHub
                    </Button>
                  </div>
                </form>
              )}

              {registerStep === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <div>
                    <h2 className="font-editorial text-3xl font-normal text-ink">
                      Verifica tu código
                    </h2>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Enviamos un código de 5 dígitos a{' '}
                      <span className="font-mono font-medium text-ink">
                        {channel === 'email' ? email : `${countryCode} ${phoneNumber}`}
                      </span>
                      .
                    </p>
                  </div>

                  <FormField
                    label="Código de verificación (5 dígitos)"
                    htmlFor="reg_otp"
                    required
                    hint={
                      expiresIn > 0
                        ? `Expira en ${Math.floor(expiresIn / 60)}:${String(expiresIn % 60).padStart(2, '0')}`
                        : 'El código anterior expiró; puedes solicitar uno nuevo.'
                    }
                  >
                    <Input
                      id="reg_otp"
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
                    Verificar código
                    <ArrowRight className="h-4 w-4" />
                  </Button>

                  <div className="flex items-center justify-between pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setRegisterStep('contact')
                        setOtpCode('')
                        setErrorMsg(null)
                      }}
                      className="text-ink-muted underline underline-offset-4 hover:text-ink"
                    >
                      Cambiar {channel === 'email' ? 'correo' : 'número'}
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={(e) => void handleSendOtp(e)}
                      className="font-medium text-terracotta hover:text-terracotta-dark disabled:opacity-50"
                    >
                      Reenviar código
                    </button>
                  </div>
                </form>
              )}

              {registerStep === 'profile' && (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <h2 className="font-editorial text-3xl font-normal text-ink">
                      Completa tu cuenta
                    </h2>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Define tus datos personales y una contraseña para iniciar sesión en el futuro.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField label="Nombre" htmlFor="reg_first" required>
                      <Input
                        id="reg_first"
                        maxLength={45}
                        placeholder="Carlos"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        required
                        autoFocus
                      />
                    </FormField>
                    <FormField label="Apellido" htmlFor="reg_last" required>
                      <Input
                        id="reg_last"
                        maxLength={45}
                        placeholder="Mendoza"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        required
                      />
                    </FormField>
                  </div>

                  <FormField
                    label="Contraseña"
                    htmlFor="reg_password"
                    required
                    hint="Mínimo 8 caracteres."
                  >
                    <Input
                      id="reg_password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      placeholder="••••••••"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                    />
                  </FormField>

                  <FormField label="Confirmar contraseña" htmlFor="reg_password_confirm" required>
                    <Input
                      id="reg_password_confirm"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      placeholder="••••••••"
                      value={regPasswordConfirm}
                      onChange={(e) => setRegPasswordConfirm(e.target.value)}
                      required
                    />
                  </FormField>

                  {channel === 'phone' && (
                    <FormField
                      label="Correo electrónico (opcional)"
                      htmlFor="reg_opt_email"
                      hint="Te permite recibir avisos de pedidos y acceder también con correo."
                    >
                      <Input
                        id="reg_opt_email"
                        type="email"
                        placeholder="tu@correo.com"
                        value={optionalEmail}
                        onChange={(e) => setOptionalEmail(e.target.value)}
                      />
                    </FormField>
                  )}

                  <FormField label="Fecha de nacimiento (opcional)" htmlFor="reg_bday">
                    <Input
                      id="reg_bday"
                      type="date"
                      value={birthday}
                      onChange={(e) => setBirthday(e.target.value)}
                    />
                  </FormField>

                  <Button type="submit" size="lg" fullWidth loading={loading}>
                    Crear cuenta y entrar
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>
              )}
            </div>
          )}

          {/* ================= FORGOT PASSWORD MODE ================= */}
          {mode === 'forgot' && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-2 text-[11px] font-medium tracking-wider uppercase">
                <span className={forgotStep === 'contact' ? 'text-terracotta' : 'text-ink-subtle'}>
                  01. Cuenta
                </span>
                <span className="text-line-strong">/</span>
                <span className={forgotStep === 'otp' ? 'text-terracotta' : 'text-ink-subtle'}>
                  02. Código
                </span>
                <span className="text-line-strong">/</span>
                <span
                  className={forgotStep === 'new_password' ? 'text-terracotta' : 'text-ink-subtle'}
                >
                  03. Nueva contraseña
                </span>
              </div>

              {forgotStep === 'contact' && (
                <form onSubmit={handleForgotSendCode} className="space-y-5">
                  <div>
                    <h2 className="font-editorial text-3xl font-normal text-ink">
                      Recuperar contraseña
                    </h2>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Te enviaremos un código de 5 dígitos para restablecer tu contraseña.
                    </p>
                  </div>

                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setChannel('email')}
                      className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 transition-colors ${
                        channel === 'email'
                          ? 'border-ink bg-ink text-surface font-medium'
                          : 'border-line bg-surface text-ink-muted hover:border-ink hover:text-ink'
                      }`}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Correo
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel('phone')}
                      className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 transition-colors ${
                        channel === 'phone'
                          ? 'border-ink bg-ink text-surface font-medium'
                          : 'border-line bg-surface text-ink-muted hover:border-ink hover:text-ink'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      SMS
                    </button>
                  </div>

                  {channel === 'email' ? (
                    <FormField label="Correo electrónico" htmlFor="forgot_email" required>
                      <Input
                        id="forgot_email"
                        type="email"
                        placeholder="tu@correo.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </FormField>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                      <FormField label="País" htmlFor="forgot_country" className="sm:col-span-5">
                        <Select
                          id="forgot_country"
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
                        label="Teléfono"
                        htmlFor="forgot_phone"
                        required
                        className="sm:col-span-7"
                      >
                        <Input
                          id="forgot_phone"
                          type="tel"
                          inputMode="numeric"
                          placeholder="5512345678"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          required
                        />
                      </FormField>
                    </div>
                  )}

                  <Button type="submit" size="lg" fullWidth loading={loading}>
                    Enviar código de recuperación
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>
              )}

              {forgotStep === 'otp' && (
                <form onSubmit={handleForgotVerifyCode} className="space-y-5">
                  <div>
                    <h2 className="font-editorial text-3xl font-normal text-ink">
                      Ingresa el código
                    </h2>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Escribe el código de 5 dígitos enviado a{' '}
                      <span className="font-mono font-medium text-ink">
                        {channel === 'email' ? email : `${countryCode} ${phoneNumber}`}
                      </span>
                      .
                    </p>
                  </div>

                  <FormField
                    label="Código de verificación"
                    htmlFor="forgot_otp"
                    required
                    hint={
                      expiresIn > 0
                        ? `Expira en ${Math.floor(expiresIn / 60)}:${String(expiresIn % 60).padStart(2, '0')}`
                        : 'Puedes solicitar un nuevo código si expiró.'
                    }
                  >
                    <Input
                      id="forgot_otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      placeholder="48291"
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 5))}
                      className="font-mono text-center text-lg tracking-[0.45em]"
                      autoFocus
                      required
                    />
                  </FormField>

                  <Button type="submit" size="lg" fullWidth loading={loading}>
                    Validar código
                    <ArrowRight className="h-4 w-4" />
                  </Button>

                  <div className="flex items-center justify-between pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep('contact')
                        setResetOtp('')
                        setErrorMsg(null)
                      }}
                      className="text-ink-muted underline underline-offset-4 hover:text-ink"
                    >
                      Cambiar contacto
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={(e) => void handleForgotSendCode(e)}
                      className="font-medium text-terracotta hover:text-terracotta-dark disabled:opacity-50"
                    >
                      Reenviar código
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'new_password' && (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <h2 className="font-editorial text-3xl font-normal text-ink">
                      Nueva contraseña
                    </h2>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Elige una contraseña segura de al menos 8 caracteres.
                    </p>
                  </div>

                  <FormField label="Nueva contraseña" htmlFor="reset_new_pw" required>
                    <Input
                      id="reset_new_pw"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoFocus
                      required
                    />
                  </FormField>

                  <FormField label="Confirmar contraseña" htmlFor="reset_new_pw_confirm" required>
                    <Input
                      id="reset_new_pw_confirm"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      placeholder="••••••••"
                      value={newPasswordConfirm}
                      onChange={(e) => setNewPasswordConfirm(e.target.value)}
                      required
                    />
                  </FormField>

                  <Button type="submit" size="lg" fullWidth loading={loading}>
                    Guardar nueva contraseña
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
