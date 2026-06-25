import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getProfessionisti,
  createProfessionista,
  updateProfessionista,
  toggleAttivo,
  downloadProfessionistiTemplate,
  bulkImportProfessionistiPreview,
  bulkImportProfessionistiConfirm,
} from '@/api/professionisti'
import type {
  ProfessionistaCreate,
  ProfessionistaUpdate,
  ProfessionistiFilters,
  AttivoToggle,
} from '@/types'
import { toast } from 'sonner'

export function useProfessionisti(filters: ProfessionistiFilters = {}) {
  return useQuery({
    queryKey: ['professionisti', filters],
    queryFn: () => getProfessionisti(filters),
  })
}

export function useCreateProfessionista() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ProfessionistaCreate) => createProfessionista(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['professionisti'] })
      toast.success('Professionista creato con successo')
    },
    onError: () => {
      toast.error('Errore nella creazione del professionista')
    },
  })
}

export function useUpdateProfessionista() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string
      data: ProfessionistaUpdate
    }) => updateProfessionista(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['professionisti'] })
      toast.success('Professionista aggiornato con successo')
    },
    onError: () => {
      toast.error('Errore nell\'aggiornamento del professionista')
    },
  })
}

export function useToggleAttivo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, attivo }: { id: string; attivo: boolean }) =>
      toggleAttivo(id, { attivo }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['professionisti'] })
      toast.success('Stato aggiornato')
    },
    onError: () => {
      toast.error('Errore nell\'aggiornamento dello stato')
    },
  })
}

export function useDownloadProfessionistiTemplate() {
  return useMutation({
    mutationFn: downloadProfessionistiTemplate,
    onError: () => toast.error('Errore nel download del template'),
  })
}

export function useBulkImportProfessionistiPreview() {
  return useMutation({
    mutationFn: (file: File) => bulkImportProfessionistiPreview(file),
    onError: () => toast.error("Errore nell'analisi del file Excel"),
  })
}

export function useBulkImportProfessionistiConfirm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (righe: ProfessionistaCreate[]) => bulkImportProfessionistiConfirm(righe),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['professionisti'] })
      toast.success(`${data.importati} professionisti importati con successo`)
    },
    onError: () => toast.error("Errore durante l'importazione"),
  })
}
