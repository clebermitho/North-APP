import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus, X } from 'lucide-react'
import { parseDecimal } from '../lib/format'

// ------------------------------------------------------------ Sheet (modal inferior)

export function Sheet({
  open, onClose, title, children, actions,
}: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="sheet-handle" />
        {title !== undefined && (
          <div className="sheet-header">
            <h2>{title}</h2>
            {actions}
            <button className="icon-btn" onClick={onClose} aria-label="Fechar">
              <X />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmSheet({
  open, onClose, onConfirm, title, message, confirmLabel = 'Confirmar', danger,
}: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; message?: ReactNode; confirmLabel?: string; danger?: boolean
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="stack">
        {message && <p className="muted">{message}</p>}
        <div className="grid-2">
          <button className="btn btn-lg" onClick={onClose}>Cancelar</button>
          <button
            className={`btn btn-lg ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => { onConfirm(); onClose() }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Sheet>
  )
}

// ------------------------------------------------------------ Stepper numérico

export function Stepper({
  value, onChange, step = 1, min = 0, max = 9999, decimals = false, ariaLabel,
}: {
  value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; decimals?: boolean; ariaLabel?: string
}) {
  const [text, setText] = useState(formatValue(value))
  const editing = useRef(false)

  useEffect(() => {
    if (!editing.current) setText(formatValue(value))
  }, [value])

  const clamp = (n: number) => Math.min(max, Math.max(min, n))
  const bump = (dir: 1 | -1) => {
    const next = clamp(Math.round((value + dir * step) * 100) / 100)
    onChange(next)
    setText(formatValue(next))
  }

  return (
    <div className="stepper">
      <button type="button" onClick={() => bump(-1)} aria-label="Diminuir" tabIndex={-1}>
        <Minus />
      </button>
      <input
        aria-label={ariaLabel}
        inputMode={decimals ? 'decimal' : 'numeric'}
        value={text}
        onFocus={(e) => { editing.current = true; e.target.select() }}
        onChange={(e) => {
          setText(e.target.value)
          const n = parseDecimal(e.target.value)
          if (n !== null) onChange(clamp(decimals ? n : Math.round(n)))
        }}
        onBlur={() => { editing.current = false; setText(formatValue(value)) }}
      />
      <button type="button" onClick={() => bump(1)} aria-label="Aumentar" tabIndex={-1}>
        <Plus />
      </button>
    </div>
  )
}

function formatValue(n: number) {
  return String(Math.round(n * 100) / 100).replace('.', ',')
}

// ------------------------------------------------------------ Progresso

export function ProgressBar({ value, max, variant }: { value: number; max: number; variant?: 'protein' | 'water' | 'carbs' | 'fat' }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const over = max > 0 && value > max * 1.1 && !variant
  return (
    <div className={`bar ${variant ?? ''} ${over ? 'over' : ''}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Ring({
  value, max, size = 92, stroke = 9, color = 'var(--accent)', children,
}: { value: number; max: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div className="ring-label">{children}</div>
    </div>
  )
}

// ------------------------------------------------------------ Estados

export function Loading() {
  return (
    <div className="loading-screen">
      <div className="spinner" />
    </div>
  )
}

export function Skeleton({ height = 80 }: { height?: number }) {
  return <div className="skeleton" style={{ height }} />
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <p className="bold" style={{ color: 'var(--text)' }}>{title}</p>
      {children && <div className="small" style={{ marginTop: 4 }}>{children}</div>}
    </div>
  )
}

export function ErrorBox({ error }: { error: unknown }) {
  return (
    <div className="callout warn">
      <span>Não foi possível carregar: {error instanceof Error ? error.message : String(error)}</span>
    </div>
  )
}
