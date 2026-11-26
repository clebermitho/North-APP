import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

interface ToastItem {
  id: number
  message: string
  actionLabel?: string
  onAction?: () => void
  error?: boolean
}

type Show = (message: string, opts?: { actionLabel?: string; onAction?: () => void; error?: boolean; duration?: number }) => void

const ToastContext = createContext<Show>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const dismiss = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), [])

  const show = useCallback<Show>((message, opts = {}) => {
    const id = ++seq.current
    setItems((list) => [...list.slice(-2), { id, message, ...opts }])
    window.setTimeout(() => dismiss(id), opts.duration ?? (opts.onAction ? 5000 : 2600))
  }, [dismiss])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.error ? 'error' : ''}`}>
            <span className="grow">{t.message}</span>
            {t.onAction && (
              <button onClick={() => { t.onAction?.(); dismiss(t.id) }}>{t.actionLabel ?? 'Desfazer'}</button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  return useContext(ToastContext)
}
