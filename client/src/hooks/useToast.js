import { useContext } from 'react'
import { ToastContext } from '../context/toastContext'

export default function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used inside <ToastProvider>')
  }
  return ctx
}

export const useToastValue = () => {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToastValue must be used inside <ToastProvider>')
  }
  return ctx
}
