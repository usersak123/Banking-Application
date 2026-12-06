import * as React from 'react'
import { cn } from '@/lib/utils'

const field =
  'h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-none ' +
  'placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...p }, ref) => <input ref={ref} className={cn(field, className)} {...p} />,
)
Input.displayName = 'Input'

export const Select = ({ className, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className={cn(field, className)} {...p} />
)

export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn('mb-1 block text-xs font-medium text-muted-foreground', className)} {...p} />
)
