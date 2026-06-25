import client from './client'
import type {
  Professionista,
  ProfessionistaCreate,
  ProfessionistaUpdate,
  ProfessionistiFilters,
  AttivoToggle,
  ProfessionistaBulkPreviewResponse, BulkConfirmResponse,
} from '@/types'

export async function getProfessionisti(
  filters: ProfessionistiFilters = {}
): Promise<Professionista[]> {
  const params: Record<string, string | boolean> = {}
  if (filters.categoria) params.categoria = filters.categoria
  if (filters.zona) params.zona = filters.zona
  if (filters.attivo !== undefined) params.attivo = filters.attivo

  const response = await client.get<Professionista[]>('/api/v1/professionisti', {
    params,
  })
  return response.data
}

export async function getProfessionista(id: string): Promise<Professionista> {
  const response = await client.get<Professionista>(
    `/api/v1/professionisti/${id}`
  )
  return response.data
}

export async function createProfessionista(
  data: ProfessionistaCreate
): Promise<Professionista> {
  const response = await client.post<Professionista>(
    '/api/v1/professionisti',
    data
  )
  return response.data
}

export async function updateProfessionista(
  id: string,
  data: ProfessionistaUpdate
): Promise<Professionista> {
  const response = await client.put<Professionista>(
    `/api/v1/professionisti/${id}`,
    data
  )
  return response.data
}

export async function toggleAttivo(
  id: string,
  data: AttivoToggle
): Promise<Professionista> {
  const response = await client.patch<Professionista>(
    `/api/v1/professionisti/${id}/attivo`,
    data
  )
  return response.data
}

export async function downloadProfessionistiTemplate(): Promise<void> {
  const response = await client.get('/api/v1/professionisti/template', {
    responseType: 'blob',
  })
  const url = URL.createObjectURL(new Blob([response.data]))
  const a = document.createElement('a')
  a.href = url
  a.download = 'template_professionisti.xlsx'
  a.click()
  URL.revokeObjectURL(url)
}

export async function bulkImportProfessionistiPreview(
  file: File
): Promise<ProfessionistaBulkPreviewResponse> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await client.post<ProfessionistaBulkPreviewResponse>(
    '/api/v1/professionisti/bulk-import/preview',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  )
  return response.data
}

export async function bulkImportProfessionistiConfirm(
  righe: ProfessionistaCreate[]
): Promise<BulkConfirmResponse> {
  const response = await client.post<BulkConfirmResponse>(
    '/api/v1/professionisti/bulk-import/confirm',
    { righe }
  )
  return response.data
}
