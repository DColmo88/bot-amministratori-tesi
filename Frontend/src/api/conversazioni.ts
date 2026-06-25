import client from './client'
import type {
  Conversazione,
  PaginatedResponse,
  ConversazioniFilters,
  StatoUpdate,
  AssegnaProfessionista,
} from '@/types'

export async function getConversazioni(
  filters: ConversazioniFilters = {}
): Promise<PaginatedResponse<Conversazione>> {
  const params: Record<string, string | number | boolean> = {}

  if (filters.stato) params.stato = filters.stato
  if (filters.urgenza) params.urgenza = filters.urgenza
  if (filters.categoria) params.categoria = filters.categoria
  if (filters.condominio_id) params.condominio_id = filters.condominio_id
  if (filters.emergenza_flag !== undefined) params.emergenza_flag = filters.emergenza_flag
  if (filters.data_da) params.data_da = filters.data_da
  if (filters.data_a) params.data_a = filters.data_a
  params.page = filters.page ?? 1
  params.page_size = filters.page_size ?? 20

  const response = await client.get<PaginatedResponse<Conversazione>>(
    '/api/v1/conversazioni',
    { params }
  )
  return response.data
}

export async function getConversazione(id: string): Promise<Conversazione> {
  const response = await client.get<Conversazione>(`/api/v1/conversazioni/${id}`)
  return response.data
}

export async function updateStato(
  id: string,
  data: StatoUpdate
): Promise<Conversazione> {
  const response = await client.patch<Conversazione>(
    `/api/v1/conversazioni/${id}/stato`,
    data
  )
  return response.data
}

export async function assegnaProfessionista(
  id: string,
  data: AssegnaProfessionista
): Promise<Conversazione> {
  const response = await client.post<Conversazione>(
    `/api/v1/conversazioni/${id}/assegna`,
    data
  )
  return response.data
}

export async function updateNoteInterne(
  id: string,
  note_interne: string | null
): Promise<Conversazione> {
  const response = await client.patch<Conversazione>(
    `/api/v1/conversazioni/${id}/note`,
    { note_interne }
  )
  return response.data
}

export async function riprocessaConversazione(id: string): Promise<Conversazione> {
  const response = await client.post<Conversazione>(
    `/api/v1/conversazioni/${id}/riprocessa`
  )
  return response.data
}
