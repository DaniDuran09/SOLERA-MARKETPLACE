import {
  forwardRef,
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { AlertTriangle, Loader2, RefreshCw, X } from 'lucide-react'

// ==========================================
// BUTTON
// ==========================================
type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'forest'
type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  fullWidth?: boolean
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-ink text-surface hover:bg-[#2C2A26] active:bg-ink border border-ink disabled:bg-ink/40 disabled:border-transparent',
  secondary:
    'bg-terracotta text-surface hover:bg-terracotta-dark active:bg-terracotta border border-terracotta disabled:bg-terracotta/45 disabled:border-transparent',
  forest:
    'bg-forest text-surface hover:bg-forest-dark border border-forest disabled:bg-forest/45 disabled:border-transparent',
  outline:
    'bg-transparent text-ink border border-line-strong hover:border-ink hover:bg-stone/50 disabled:opacity-45',
  ghost: 'bg-transparent text-ink-muted hover:text-ink hover:bg-stone/70 border border-transparent',
  danger:
    'bg-danger text-surface hover:bg-[#991B1B] border border-danger disabled:bg-danger/45 disabled:border-transparent',
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-sm gap-2',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      fullWidth = false,
      className,
      disabled,
      children,
      ...props
    },
    ref
  ) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex cursor-pointer items-center justify-center rounded-[4px] font-medium tracking-[0.01em] transition-colors duration-150 disabled:cursor-not-allowed',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />}
      {children}
    </button>
  )
)
Button.displayName = 'Button'

// ==========================================
// FORM FIELDS
// ==========================================
export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string
  htmlFor?: string
  hint?: string
  error?: string
  required?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-xs font-medium tracking-wide text-ink uppercase">
        {label}
        {required && <span className="ml-1 text-terracotta">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-subtle">{hint}</p>
      ) : null}
    </div>
  )
}

const fieldBaseClass =
  'w-full rounded-[4px] border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle/75 transition-colors hover:border-line-strong focus:border-ink focus:outline-none disabled:bg-stone/60 disabled:text-ink-muted'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={clsx(fieldBaseClass, 'h-10', className)} {...props} />
  )
)
Input.displayName = 'Input'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={clsx(fieldBaseClass, 'h-10', className)} {...props}>
      {children}
    </select>
  )
)
Select.displayName = 'Select'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={clsx(fieldBaseClass, 'min-h-[88px] py-2.5', className)} {...props} />
  )
)
Textarea.displayName = 'Textarea'

// ==========================================
// STATUS BADGE (understated editorial label)
// ==========================================
const TONE_CLASSES: Record<'neutral' | 'info' | 'warning' | 'success' | 'danger', string> = {
  neutral: 'bg-stone text-ink-muted border-line',
  info: 'bg-forest-soft text-forest border-forest/20',
  warning: 'bg-[#FBF3E4] text-[#8F5300] border-[#E7CFA2]',
  success: 'bg-[#E9F4EE] text-success border-[#BFE0CE]',
  danger: 'bg-[#FCECEC] text-danger border-[#F2C3C3]',
}

export function StatusBadge({
  label,
  tone = 'neutral',
  className,
}: {
  label: string
  tone?: 'neutral' | 'info' | 'warning' | 'success' | 'danger'
  className?: string
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-[3px] border px-2 py-0.5 text-[11px] font-medium tracking-wide',
        TONE_CLASSES[tone],
        className
      )}
    >
      {label}
    </span>
  )
}

// ==========================================
// MODAL & CONFIRM DIALOG
// ==========================================
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  maxWidth?: string
}) {
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={clsx(
          'animate-fade-in max-h-[90vh] w-full overflow-y-auto rounded-[6px] border border-line bg-surface p-6 shadow-[0_20px_60px_rgba(24,23,21,0.18)]',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h3 id="modal-title" className="font-editorial text-xl font-medium text-ink">
              {title}
            </h3>
            {description && <p className="mt-1 text-xs text-ink-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-[4px] p-1 text-ink-subtle transition-colors hover:bg-stone hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="pt-5">{children}</div>
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  loading = false,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'primary'
  loading?: boolean
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-ink-muted">{description}</p>
      <div className="mt-6 flex items-center justify-end gap-2.5">
        <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button type="button" variant={variant} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

// ==========================================
// EMPTY & ERROR STATES
// ==========================================
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center rounded-[6px] border border-dashed border-line-strong bg-surface/60 px-6 py-14 text-center',
        className
      )}
    >
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[4px] border border-line bg-canvas text-ink-muted">
        {icon}
      </div>
      <h3 className="font-editorial text-xl font-normal text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function ErrorState({
  title = 'No pudimos cargar esta información',
  message,
  onRetry,
  className,
}: {
  title?: string
  message: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div
      role="alert"
      className={clsx(
        'flex flex-col items-center justify-center rounded-[6px] border border-[#F2C3C3] bg-[#FDF6F6] px-6 py-10 text-center',
        className
      )}
    >
      <AlertTriangle className="mb-3 h-6 w-6 text-danger" strokeWidth={1.6} />
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-muted">{message}</p>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Reintentar
        </Button>
      )}
    </div>
  )
}

// ==========================================
// SKELETONS
// ==========================================
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col">
      <div className="skeleton-shimmer aspect-[4/5] w-full rounded-[4px]" />
      <div className="mt-3 space-y-2">
        <div className="skeleton-shimmer h-3 w-1/3 rounded-[2px]" />
        <div className="skeleton-shimmer h-4 w-5/6 rounded-[2px]" />
        <div className="skeleton-shimmer h-4 w-1/2 rounded-[2px]" />
      </div>
    </div>
  )
}
