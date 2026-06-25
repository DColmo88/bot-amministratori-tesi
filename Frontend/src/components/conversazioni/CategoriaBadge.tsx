import { Badge } from '@/components/ui/badge'
import { categoriaColor, categoriaLabel } from '@/lib/utils'
import type { Categoria } from '@/types'

interface CategoriaBadgeProps {
  categoria: Categoria
}

export default function CategoriaBadge({ categoria }: CategoriaBadgeProps) {
  return (
    <Badge variant="outline" className={categoriaColor[categoria]}>
      {categoriaLabel[categoria]}
    </Badge>
  )
}
