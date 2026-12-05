import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-11 w-full rounded-xl border border-pitch-900/15 bg-white px-3.5 text-sm text-ink shadow-sm outline-none transition placeholder:text-pitch-800/35 focus:border-pitch-500 focus:ring-4 focus:ring-pitch-500/10 disabled:bg-pitch-50',
      className,
    )}
    {...props}
  />
))
Input.displayName = 'Input'

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'h-11 w-full appearance-none rounded-xl border border-pitch-900/15 bg-white px-3.5 text-sm text-ink shadow-sm outline-none transition focus:border-pitch-500 focus:ring-4 focus:ring-pitch-500/10 disabled:bg-pitch-50',
      className,
    )}
    {...props}
  >
    {children}
  </select>
))
Select.displayName = 'Select'

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'min-h-24 w-full rounded-xl border border-pitch-900/15 bg-white px-3.5 py-3 text-sm text-ink shadow-sm outline-none transition placeholder:text-pitch-800/35 focus:border-pitch-500 focus:ring-4 focus:ring-pitch-500/10',
      className,
    )}
    {...props}
  />
))
Textarea.displayName = 'Textarea'

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-pitch-800/70',
        className,
      )}
      {...props}
    />
  )
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
      {hint ? <p className="mt-1 text-xs text-pitch-800/50">{hint}</p> : null}
    </div>
  )
}
