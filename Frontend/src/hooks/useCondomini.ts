import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getCondomini,
  createCondominio,
  updateCondominio,
  deleteCondominio,
  extractFromDocument,
  downloadCondominiTemplate,
  bulkImportCondominiPreview,
  bulkImportCondominiConfirm,
} from '@/api/condomini'
import type { CondominioCreate, CondominioUpdate } from '@/types'
import { toast } from 'sonner'

export function useCondomini() {
  return useQuery({
    queryKey: ['condomini'],
    queryFn: getCondomini,
  })
}

export function useCreateCondominio() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CondominioCreate) => createCondominio(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['condomini'] })
      toast.success('Condominio creato con successo')
    },
    onError: () => {
      toast.error('Errore nella creazione del condominio')
    },
  })
}

export function useUpdateCondominio() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CondominioUpdate }) =>
      updateCondominio(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['condomini'] })
      toast.success('Condominio aggiornato con successo')
    },
    onError: () => {
      toast.error('Errore nell\'aggiornamento del condominio')
    },
  })
}

export function useDeleteCondominio() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteCondominio(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['condomini'] })
      toast.success('Condominio disattivato con successo')
    },
    onError: () => {
      toast.error('Errore nella disattivazione del condominio')
    },
  })
}

export function useExtractFromDocument() {
  return useMutation({
    mutationFn: (file: File) => extractFromDocument(file),
    onError: () => {
      toast.error('Errore nell\'estrazione dal documento')
    },
  })
}

export function useDownloadCondominiTemplate() {
  return useMutation({
    mutationFn: downloadCondominiTemplate,
    onError: () => toast.error('Errore nel download del template'),
  })
}

export function useBulkImportCondominiPreview() {
  return useMutation({
    mutationFn: (file: File) => bulkImportCondominiPreview(file),
    onError: () => toast.error("Errore nell'analisi del file Excel"),
  })
}

export function useBulkImportCondominiConfirm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (righe: CondominioCreate[]) => bulkImportCondominiConfirm(righe),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['condomini'] })
      toast.success(`${data.importati} condomini importati con successo`)
    },
    onError: () => toast.error("Errore durante l'importazione"),
  })
}
