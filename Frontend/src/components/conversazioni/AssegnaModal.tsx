import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useProfessionisti } from '@/hooks/useProfessionisti'
import { useAssegnaProfessionista } from '@/hooks/useConversazioni'
import type { Categoria } from '@/types'
import { categoriaLabel } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { Check, User } from 'lucide-react'

interface AssegnaModalProps {
  open: boolean
  onClose: () => void
  conversazioneId: string
  categoriaConsigliata?: Categoria | null
}

export default function AssegnaModal({
  open,
  onClose,
  conversazioneId,
  categoriaConsigliata,
}: AssegnaModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { data: professionisti, isLoading } = useProfessionisti({
    attivo: true,
  })
  const assegnaMutation = useAssegnaProfessionista()

  // Sort: matching category first
  const sorted = [...(professionisti ?? [])].sort((a, b) => {
    if (categoriaConsigliata) {
      if (a.categoria === categoriaConsigliata && b.categoria !== categoriaConsigliata) return -1
      if (b.categoria === categoriaConsigliata && a.categoria !== categoriaConsigliata) return 1
    }
    return a.nome.localeCompare(b.nome)
  })

  const handleAssegna = async () => {
    if (!selectedId) return
    await assegnaMutation.mutateAsync({
      id: conversazioneId,
      data: { professionista_id: selectedId },
    })
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Assegna Professionista</DialogTitle>
          {categoriaConsigliata && (
            <p className="text-sm text-muted-foreground">
              Categoria consigliata:{' '}
              <span className="font-medium">
                {categoriaLabel[categoriaConsigliata]}
              </span>
            </p>
          )}
        </DialogHeader>

        <div className="overflow-y-auto max-h-[50vh] space-y-1">
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Caricamento...
            </p>
          ) : sorted.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Nessun professionista attivo trovato
            </p>
          ) : (
            sorted.map((prof) => (
              <button
                key={prof.id}
                onClick={() => setSelectedId(prof.id)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors',
                  selectedId === prof.id
                    ? 'border-primary bg-primary/5 dark:bg-primary/10'
                    : 'border-border hover:bg-muted/50',
                  categoriaConsigliata &&
                    prof.categoria === categoriaConsigliata &&
                    selectedId !== prof.id &&
                    'border-primary/20 bg-primary/[0.03] dark:bg-primary/[0.05]'
                )}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted">
                  <User className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    {prof.nome}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {categoriaLabel[prof.categoria]}
                    {prof.zona && ` - ${prof.zona}`}
                  </p>
                </div>
                {selectedId === prof.id && (
                  <Check className="h-5 w-5 text-primary" />
                )}
              </button>
            ))
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annulla
          </Button>
          <Button
            onClick={handleAssegna}
            disabled={!selectedId || assegnaMutation.isPending}
          >
            {assegnaMutation.isPending ? 'Assegnando...' : 'Assegna'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
