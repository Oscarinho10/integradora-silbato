import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export function Logo({
  className,
  compact = false,
  light = false,
}: {
  className?: string
  compact?: boolean
  light?: boolean
}) {
  return (
    <Link
      to="/"
      className={cn('group flex items-center gap-3', className)}
      aria-label="Silbato, inicio"
    >
      <span
        className={cn(
          'relative grid size-10 shrink-0 place-items-center rounded-2xl shadow-soft transition group-hover:-rotate-6',
          light ? 'bg-lime-accent text-pitch-950' : 'bg-pitch-900 text-lime-accent',
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="size-5"
          aria-hidden="true"
        >
          <path
            d="M4 14.5 9.5 9l3 3L18 6.5M6.5 5.5a7 7 0 1 0 0 13h8a5.5 5.5 0 0 0 0-11h-8a3 3 0 0 0 0 6h5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-display text-[19px] font-bold tracking-tight',
              light ? 'text-white' : 'text-ink',
            )}
          >
            Silbato
          </span>
          <span
            className={cn(
              'mt-1 text-[9px] font-bold uppercase tracking-[0.28em]',
              light ? 'text-white/45' : 'text-pitch-800/45',
            )}
          >
            Liga · Offline
          </span>
        </span>
      ) : null}
    </Link>
  )
}
