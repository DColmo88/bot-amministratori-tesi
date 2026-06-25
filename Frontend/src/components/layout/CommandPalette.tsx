import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { useUiStore } from '@/stores/uiStore'
import { useConversazioni } from '@/hooks/useConversazioni'
import { useCondomini } from '@/hooks/useCondomini'
import { useProfessionisti } from '@/hooks/useProfessionisti'
import UrgenzaBadge from '@/components/conversazioni/UrgenzaBadge'
import StatoBadge from '@/components/conversazioni/StatoBadge'
import { categoriaLabel } from '@/lib/utils'
import {
  MessageSquareWarning,
  Building2,
  Wrench,
  AlertTriangle,
  LayoutDashboard,
  Zap,
} from 'lucide-react'

export default function CommandPalette() {
  const { commandPaletteOpen, closeCommandPalette } = useUiStore()
  const navigate = useNavigate()

  const { data: convData } = useConversazioni({ page_size: 50 })
  const { data: condomini } = useCondomini()
  const { data: professionisti } = useProfessionisti()

  const conversations = convData?.items ?? []

  const goTo = (path: string) => {
    navigate(path)
    closeCommandPalette()
  }

  const filteredConversations = useMemo(
    () => conversations.slice(0, 5),
    [conversations]
  )

  return (
    <CommandDialog open={commandPaletteOpen} onOpenChange={(open) => !open && closeCommandPalette()}>
      <CommandInput placeholder="Cerca segnalazioni, condomini, professionisti..." />
      <CommandList>
        <CommandEmpty>Nessun risultato trovato.</CommandEmpty>

        <CommandGroup heading="Azioni rapide">
          <CommandItem onSelect={() => goTo('/segnalazioni?urgenza=emergenza')}>
            <AlertTriangle className="mr-2 h-4 w-4 text-red-500" />
            Vedi Emergenze
          </CommandItem>
          <CommandItem onSelect={() => goTo('/segnalazioni?stato=nuovo')}>
            <Zap className="mr-2 h-4 w-4 text-blue-500" />
            Nuove da gestire
          </CommandItem>
          <CommandItem onSelect={() => goTo('/')}>
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Dashboard
          </CommandItem>
        </CommandGroup>

        {filteredConversations.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Segnalazioni recenti">
              {filteredConversations.map((conv) => (
                <CommandItem
                  key={conv.id}
                  onSelect={() => goTo(`/segnalazioni/${conv.id}`)}
                  className="flex items-center gap-2"
                >
                  <MessageSquareWarning className="mr-1 h-4 w-4 text-gray-400 shrink-0" />
                  <span className="flex-1 truncate text-sm">
                    {conv.descrizione_sintetica ||
                      conv.testo_originale?.slice(0, 60) ||
                      'Chiamata telefonica'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {conv.urgenza && (
                      <UrgenzaBadge urgenza={conv.urgenza} />
                    )}
                    <StatoBadge stato={conv.stato} />
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {condomini && condomini.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Condomini">
              {condomini.slice(0, 4).map((c) => (
                <CommandItem
                  key={c.id}
                  onSelect={() => goTo('/condomini')}
                >
                  <Building2 className="mr-2 h-4 w-4 text-primary" />
                  <span className="flex-1 truncate">{c.nome}</span>
                  <span className="text-xs text-muted-foreground truncate max-w-[120px]">
                    {c.indirizzo}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {professionisti && professionisti.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Professionisti">
              {professionisti.slice(0, 4).map((p) => (
                <CommandItem
                  key={p.id}
                  onSelect={() => goTo('/professionisti')}
                >
                  <Wrench className="mr-2 h-4 w-4 text-gray-400" />
                  <span className="flex-1 truncate">{p.nome}</span>
                  <span className="text-xs text-muted-foreground">
                    {categoriaLabel[p.categoria]}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  )
}
