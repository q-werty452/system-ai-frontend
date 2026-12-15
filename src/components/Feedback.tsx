import { useCallback, useState, type ReactNode } from 'react'
import { ToastContext, type ToastKind } from './toast'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; kind: ToastKind; id: number } | null>(null)

  const show = useCallback((text: string, kind: ToastKind = 'info') => {
    const id = Date.now()
    setToast({ text, kind, id })
    window.setTimeout(() => setToast((current) => (current?.id === id ? null : current)), 3500)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div className={`toast ${toast.kind === 'error' ? 'error' : ''}`} role="status">
          {toast.text}
        </div>
      )}
    </ToastContext.Provider>
  )
}
