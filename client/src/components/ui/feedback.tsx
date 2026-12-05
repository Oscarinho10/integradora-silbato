import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-pitch-600', className)} />
}

export function PageLoader({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="flex flex-col items-center gap-3 text-pitch-800/60">
        <Spinner className="size-7" />
        <p className="text-sm">{label}</p>
      </div>
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-pitch-900/15 bg-white/50 px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-pitch-100 text-pitch-600">
        {icon}
      </div>
      <div>
        <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
        {description ? (
          <p className="mx-auto mt-1 max-w-sm text-sm text-pitch-800/60">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-pitch-900/8', className)}
    />
  )
}

export function TeamCrest({
  name,
  color,
  size = 'md',
  className,
}: {
  name: string
  color?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const sizes = {
    sm: 'size-8 text-[10px]',
    md: 'size-10 text-xs',
    lg: 'size-14 text-base',
  }
  const short = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  return (
    <div
      className={cn(
        'grid shrink-0 place-items-center rounded-2xl font-display font-bold text-white shadow-sm',
        sizes[size],
        className,
      )}
      style={{ backgroundColor: color ?? '#25694b' }}
      aria-hidden
    >
      {short}
    </div>
  )
}
