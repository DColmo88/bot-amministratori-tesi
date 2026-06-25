import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getConversazioni,
  getConversazione,
  updateStato,
  assegnaProfessionista,
  updateNoteInterne,
  riprocessaConversazione,
} from '@/api/conversazioni'
import type {
  ConversazioniFilters,
  StatoUpdate,
  AssegnaProfessionista,
} from '@/types'
import { toast } from 'sonner'

export function useConversazioni(filters: ConversazioniFilters = {}) {
  return useQuery({
    queryKey: ['conversazioni', filters],
    queryFn: () => getConversazioni(filters),
    placeholderData: (prev) => prev,
  })
}

export function useConversazione(id: string) {
  return useQuery({
    queryKey: ['conversazione', id],
    queryFn: () => getConversazione(id),
    enabled: !!id,
  })
}

export function useUpdateStato() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: StatoUpdate }) =>
      updateStato(id, data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['conversazioni'] })
      queryClient.invalidateQueries({
        queryKey: ['conversazione', variables.id],
      })
      toast.success('Stato aggiornato con successo')
    },
    onError: () => {
      toast.error('Errore nell\'aggiornamento dello stato')
    },
  })
}

export function useAssegnaProfessionista() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string
      data: AssegnaProfessionista
    }) => assegnaProfessionista(id, data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['conversazioni'] })
      queryClient.invalidateQueries({
        queryKey: ['conversazione', variables.id],
      })
      toast.success('Professionista assegnato con successo')
    },
    onError: () => {
      toast.error('Errore nell\'assegnazione del professionista')
    },
  })
}

export function useNoteInterne(convId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (note: string | null) => updateNoteInterne(convId, note),
    onSuccess: (updated) => {
      queryClient.setQueryData(['conversazione', convId], updated)
      toast.success('Note salvate')
    },
    onError: () => {
      toast.error('Errore nel salvataggio delle note')
    },
  })
}

export function useRiprocessa() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => riprocessaConversazione(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(['conversazione', updated.id], updated)
      queryClient.invalidateQueries({ queryKey: ['conversazioni'] })
      toast.success('Riclassificazione completata')
    },
    onError: () => {
      toast.error('Riclassificazione fallita. Riprova tra qualche minuto.')
    },
  })
}
