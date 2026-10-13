import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { IconAlert, IconCheck, IconClose, IconInfo } from './components/Icons'

type ToastType = 'success' | 'error' | 'info'
type Toast = { id: number; type: ToastType; title?: string; message?: string; dismissing: boolean }
type Notify = (title?: string, message?: string) => void
export type ToastApi = Record<ToastType, Notify>

const ToastContext = createContext<ToastApi | null>(null)
let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, dismissing: true } : t)))
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 300)
  }, [])

  // Objeto estável (doc 05 §1.3): consumidores podem pô-lo em deps sem re-disparar efeitos.
  const api = useMemo<ToastApi>(() => {
    const add = (type: ToastType): Notify => (title, message) => {
      const id = ++nextId
      setToasts((prev) => [...prev, { id, type, title, message, dismissing: false }])
      setTimeout(() => dismiss(id), 4000)
    }
    return { success: add('success'), error: add('error'), info: add('info') }
  }, [dismiss])

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toasts.length > 0 && (
        <div className="toast-container">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.type} ${t.dismissing ? 'dismissing' : ''}`}>
              <span className="toast-icon">
                {t.type === 'success' ? <IconCheck /> : t.type === 'error' ? <IconAlert /> : <IconInfo />}
              </span>
              <div className="toast-content">
                {t.title && <div className="toast-title">{t.title}</div>}
                {t.message && <div className="toast-message">{t.message}</div>}
              </div>
              <button className="toast-close" onClick={() => dismiss(t.id)} aria-label="Fechar aviso">
                <IconClose />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast fora do ToastProvider')
  return ctx
}
