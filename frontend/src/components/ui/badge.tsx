import { cn } from '@/lib/utils'

const tones: Record<string, string> = {
  SUCCESS: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  ACTIVE: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  REJECTED: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  FAILED: 'bg-red-500/15 text-red-700 dark:text-red-400',
  INACTIVE: 'bg-red-500/15 text-red-700 dark:text-red-400',
  PENDING: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
}

/** Coloured label. Pass a status such as SUCCESS and the colour is chosen for you. */
export function Badge({ children, tone, className }: { children: string; tone?: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        tones[tone ?? children] ?? 'bg-muted text-muted-foreground',
        className,
      )}
    >
      {children}
    </span>
  )
}
