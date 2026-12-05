import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

type BadgeVariant =
  | 'default'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'outline'

const variants: Record<BadgeVariant, string> = {
  default: 'bg-pitch-100 text-pitch-800',
  success: 'bg-emerald-100 text-emerald-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-red-100 text-red-700',
  info: 'bg-sky-100 text-sky-800',
  outline: 'border border-current/20 bg-transparent',
}

export function Badge({
  className,
  variant = 'default',
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
}

export function statusBadge(status?: string) {
  switch (status) {
    case 'finalized':
      return <Badge variant="default">Finalizado</Badge>
    case 'live':
      return <Badge variant="danger">En vivo</Badge>
    case 'scheduled':
      return <Badge variant="info">Programado</Badge>
    case 'cancelled':
      return <Badge variant="outline">Cancelado</Badge>
    default:
      return <Badge variant="outline">{status ?? '—'}</Badge>
  }
}
