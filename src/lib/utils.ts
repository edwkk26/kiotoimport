import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number, currency = 'COP'): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(dateStr))
}

export function formatDateTime(dateStr: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateStr))
}

export function getWhatsAppUrl(phone: string, message = ''): string {
  const cleanPhone = phone.replace(/\D/g, '')
  const encodedMessage = encodeURIComponent(message)
  return `https://wa.me/${cleanPhone}${message ? `?text=${encodedMessage}` : ''}`
}

export function generateSKU(name: string, category: string): string {
  const nameCode = name.substring(0, 3).toUpperCase().replace(/\s/g, '')
  const catCode = category.substring(0, 2).toUpperCase()
  const random = Math.random().toString(36).substring(2, 5).toUpperCase()
  return `${catCode}-${nameCode}-${random}`
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout>
  return (...args: Parameters<T>) => {
    clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

export const ETIQUETAS_CLIENTE = ['mayorista', 'taller', 'frecuente', 'nuevo', 'vip'] as const
export const ESTADOS_PEDIDO = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado'] as const
export const METODOS_PAGO = ['efectivo', 'transferencia', 'tarjeta', 'nequi', 'daviplata', 'contraentrega'] as const

export type EtiquetaCliente = typeof ETIQUETAS_CLIENTE[number]
export type EstadoPedido = typeof ESTADOS_PEDIDO[number]
export type MetodoPago = typeof METODOS_PAGO[number]

export const ESTADO_COLORS: Record<string, string> = {
  pendiente: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  pagado: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  enviado: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  entregado: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  cancelado: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
}

export const ETIQUETA_COLORS: Record<string, string> = {
  mayorista: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  taller: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  frecuente: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  nuevo: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400',
  vip: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
}
