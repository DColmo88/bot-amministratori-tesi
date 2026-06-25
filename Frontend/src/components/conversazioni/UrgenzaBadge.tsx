import { Badge } from '@/components/ui/badge'
import { urgenzaColor, urgenzaLabel } from '@/lib/utils'
import type { Urgenza } from '@/types'
import { AlertTriangle } from 'lucide-react'

interface UrgenzaBadgeProps {
  urgenza: Urgenza
  showIcon?: boolean
}

export default function UrgenzaBadge({
  urgenza,
  showIcon = false,
}: UrgenzaBadgeProps) {
  return (
    <Badge variant="outline" className={urgenzaColor[urgenza]}>
      {showIcon && urgenza === 'emergenza' && (
        <AlertTriangle className="mr-1 h-3 w-3" />
      )}
      {urgenzaLabel[urgenza]}
    </Badge>
  )
}
