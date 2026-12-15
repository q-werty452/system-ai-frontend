import { createContext, useContext } from 'react'

export type ToastKind = 'info' | 'error'
export type ShowToast = (text: string, kind?: ToastKind) => void

export const ToastContext = createContext<ShowToast>(() => undefined)

export function useToast(): ShowToast {
  return useContext(ToastContext)
}
