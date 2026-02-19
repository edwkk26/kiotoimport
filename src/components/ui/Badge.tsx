import { cn } from '@/lib/utils'
import { ESTADO_COLORS, ETIQUETA_COLORS } from '@/lib/utils'

interface BadgeProps {
  label: string
  type?: 'estado' | 'etiqueta' | 'custom'
  className?: string
}

export function Badge({ label, type = 'custom', className }: BadgeProps) {
  let colorClass = className ?? ''

  if (type === 'estado') {
    colorClass = ESTADO_COLORS[label] ?? 'bg-surface-100 text-surface-600'
  } else if (type === 'etiqueta') {
    colorClass = ETIQUETA_COLORS[label] ?? 'bg-surface-100 text-surface-600'
  }

  const display = label.charAt(0).toUpperCase() + label.slice(1)

  return (
    <span className={cn('badge', colorClass)}>
      {display}
    </span>
  )
}
