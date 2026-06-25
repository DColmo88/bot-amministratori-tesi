import { Badge } from '@/components/ui/badge'
import { statoColor, statoLabel } from '@/lib/utils'
import type { Stato } from '@/types'

interface StatoBadgeProps {
  stato: Stato
}

export default function StatoBadge({ stato }: StatoBadgeProps) {
  return (
    <Badge variant="outline" className={statoColor[stato]}>
      {statoLabel[stato]}
    </Badge>
  )
}
