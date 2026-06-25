import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FilterChipProps {
  label: string
  onRemove: () => void
  variant?: 'default' | 'destructive'
}

export default function FilterChip({
  label,
  onRemove,
  variant = 'default',
}: FilterChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        variant === 'destructive'
          ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800'
          : 'bg-primary/5 text-primary border-primary/20 dark:bg-primary/10 dark:text-primary dark:border-primary/20'
      )}
    >
      {label}
      <button
        type="button"
        onClick={onRemove}
        className={cn(
          'ml-0.5 rounded-full p-0.5 hover:opacity-70 transition-opacity',
          variant === 'destructive' ? 'text-red-500' : 'text-primary/70'
        )}
        aria-label={`Rimuovi filtro ${label}`}
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  )
}
